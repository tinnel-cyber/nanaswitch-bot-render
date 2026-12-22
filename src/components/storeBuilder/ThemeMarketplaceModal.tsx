import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Sun,
  Moon,
  Plus,
  BookmarkCheck,
  X,
  Check,
  Copy,
  Download,
  Monitor,
  Smartphone,
  Sparkles,
  Star,
  Layers,
  Puzzle,
  Trash2,
  ExternalLink,
  CreditCard,
  Maximize2,
  Minimize2,
  Globe
} from 'lucide-react';
import {
  STORE_EXTENSIONS_CATALOG,
  StoreExtensionDefinition
} from '../../themes/blankCustom/extensionsCatalog';
import {
  MarketplaceThemeItem,
  listMarketplaceThemes,
  submitMarketplaceTheme,
  purchaseOrActivateMarketplaceTheme,
  getPurchasedThemeIds
} from '../../services/themeMarketplaceService';
import {
  ThemeKitExportParams,
  ExportableBlock,
  ExportablePage,
  generateStandaloneSiteHtml
} from './funnelThemeExporter';
import { UltimateCheckout } from '../payment/UltimateCheckout';
import { getSupabaseClient } from '../../lib/supabase';
import { PLATFORM_COMMISSION_RATE, PLATFORM_COMMISSION_PERCENT, CREATOR_SHARE_PERCENT } from '../../config/commissionRates';
import { scanBuilderProjectSecurity, SecurityFinding } from './builderSecurityScanner';

export interface ThemeMarketplaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProject: ThemeKitExportParams;
  defaultAuthorName?: string;
  currentUserId?: string;
  currentUserEmail?: string;
  onInstallTheme: (theme: MarketplaceThemeItem & { themeKit?: any }) => void;
  onNotify?: (msg: string) => void;
  installedExtensions?: Record<string, any>;
  onToggleExtension?: (ext: StoreExtensionDefinition, enabled: boolean) => void;
  onUpdateExtensionSetting?: (extId: string, key: string, value: any) => void;
  isPageMode?: boolean;
}

type MarketCategory = 'all' | 'app' | 'funnel' | 'site' | 'theme' | 'extensions' | 'earnings';
type SortOption = 'popular' | 'free' | 'price-asc' | 'rating';

export interface FlexMarketItem {
  id: string;
  title: string;
  cat: 'app' | 'funnel' | 'site' | 'theme';
  catLabel: string;
  price: number; // 0 = Gratuit, otherwise EUR/FCFA display
  priceDisplay?: string;
  rating: number;
  clones: number;
  authorId?: string;
  author: string;
  verified?: boolean;
  desc: string;
  tags: string[];
  thumbType: 'crm' | 'funnel' | 'bento' | 'portal' | 'tokens' | 'shop';
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  routes: string[];
  appState: Record<string, any>;
  specs: {
    pages: number;
    cols: string;
    tokens: string;
    responsive: string;
  };
  blocks: ExportableBlock[];
  pages?: ExportablePage[];
  stepsData?: Record<string, ExportableBlock[]>;
  themeMeta?: Record<string, any>;
  isUserPublished?: boolean;
}

const STORAGE_INSTALLED_KEY = 'flexmarket_installed_v1';
const STORAGE_CUSTOM_ITEMS_KEY = 'flexmarket_custom_items_v1';
const STORAGE_THEME_MODE_KEY = 'flexmarket_theme_mode_v1';

const CAT_LABELS: Record<'app' | 'funnel' | 'site' | 'theme', string> = {
  app: 'Application SaaS',
  funnel: 'Funnel',
  site: 'Site Web',
  theme: 'Thème & Bento'
};

const INITIAL_MARKET_ITEMS: FlexMarketItem[] = [
  {
    id: 'tpl_crm_saas',
    title: 'PulseCRM — SaaS Analytics & Pipeline',
    cat: 'app',
    catLabel: 'Application SaaS',
    price: 0,
    rating: 4.9,
    clones: 1420,
    author: 'FlexCore Studio',
    verified: true,
    desc: 'Dashboard SaaS complet avec sidebar fixe, grille KPI 4 colonnes, graphique de revenus temps réel, tableau pipeline filtrable et gestion d’état AppState prête à l’emploi.',
    tags: ['SaaS', 'Dashboard', 'AppState', '4-Cols'],
    thumbType: 'crm',
    primaryColor: '#6366f1',
    accentColor: '#10b981',
    bgColor: '#08080c',
    routes: ['/dashboard', '/pipeline', '/clients', '/settings'],
    appState: { activeTab: 'overview', period: '30d', totalMRR: 48250, currency: 'EUR' },
    specs: { pages: 4, cols: '1 à 4 cols Flex', tokens: 'Dark + Royal', responsive: '100% Mobile Drawer' },
    blocks: [
      {
        id: 'crm_hero_1',
        type: 'hero',
        name: 'PulseCRM Header & KPIs',
        data: {
          title: 'PulseCRM — Pilotage Pipeline & MRR',
          subtitle: 'Suivez vos opportunités, revenus récurrents et taux de conversion en temps réel.',
          ctaText: 'Créer un deal',
          primaryColor: '#6366f1'
        }
      },
      {
        id: 'crm_bento_2',
        type: 'features',
        name: 'Grille KPI 4 Colonnes',
        data: {
          title: 'Indicateurs clés',
          items: [
            { title: 'MRR Actif', description: '48 250 € (+18.4% ce mois)' },
            { title: 'Deals en cours', description: '64 opportunités qualifiées' },
            { title: 'Taux de closing', description: '31.8% sur les 30 derniers jours' },
            { title: 'Churn mensuel', description: '1.2% — Rétention optimale' }
          ]
        }
      }
    ]
  },
  {
    id: 'tpl_funnel_ai',
    title: 'QuantumLaunch — Funnel VSL & Checkout',
    cat: 'funnel',
    catLabel: 'Funnel',
    price: 29,
    priceDisplay: '29 €',
    rating: 4.95,
    clones: 980,
    author: 'ConversionLab',
    verified: true,
    desc: 'Tunnel de vente haute conversion : page capture avec compte à rebours, page VSL vidéo + preuve sociale, bon de commande 2 étapes avec order bump et upsell 1-clic.',
    tags: ['VSL', 'Order Bump', 'Upsell', 'Stripe Ready'],
    thumbType: 'funnel',
    primaryColor: '#f59e0b',
    accentColor: '#ef4444',
    bgColor: '#0b0f19',
    routes: ['/capture', '/vsl', '/checkout', '/upsell', '/merci'],
    appState: { offerPrice: 197, orderBumpSelected: true, countdownSeconds: 900 },
    specs: { pages: 5, cols: 'Centré + 2 cols Split', tokens: 'Amber Glow', responsive: 'Sticky CTA Mobile' },
    blocks: [
      {
        id: 'fn_hero_1',
        type: 'hero',
        name: 'Capture & Promesse VSL',
        data: {
          title: 'Multipliez vos conversions par 3 grâce à l’IA appliquée',
          subtitle: 'Accédez à la masterclass privée et recevez le système complet clé-en-main.',
          ctaText: 'Accéder à l’offre maintenant',
          primaryColor: '#f59e0b'
        }
      },
      {
        id: 'fn_checkout_2',
        type: 'checkout',
        name: 'Bon de commande + Order Bump',
        data: {
          title: 'Finalisez votre commande sécurisée',
          price: '197 €',
          orderBumpTitle: '+ Ajouter le Pack Templates Pro (+29 €)'
        }
      }
    ]
  },
  {
    id: 'tpl_bento_agency',
    title: 'Kinetik Studio — Agence & Portfolio Bento',
    cat: 'site',
    catLabel: 'Site Web',
    price: 0,
    rating: 4.85,
    clones: 2150,
    author: 'DesignSystem.io',
    verified: true,
    desc: 'Site vitrine d’agence ultra-moderne bâti sur des grilles Bento asymétriques (2-cols, 3-cols, 4-cols), effets spotlight au survol, FAQ accordéon et formulaire de devis.',
    tags: ['Bento Grid', 'Spotlight', 'Agence', 'SEO'],
    thumbType: 'bento',
    primaryColor: '#3b82f6',
    accentColor: '#8b5cf6',
    bgColor: '#09090b',
    routes: ['/', '/projets', '/services', '/contact'],
    appState: { selectedService: 'branding', darkMode: true },
    specs: { pages: 4, cols: 'Bento 2-3-4-6 cols', tokens: 'Glass + Spotlight', responsive: 'Auto-stack Grid' },
    blocks: [
      {
        id: 'ag_hero_1',
        type: 'hero',
        name: 'Hero Agence Kinetik',
        data: {
          title: 'Nous concevons des produits digitaux mémorables.',
          subtitle: 'Design Systems, Applications Web & Expériences interactives sur-mesure.',
          ctaText: 'Démarrer un projet',
          primaryColor: '#3b82f6'
        }
      },
      {
        id: 'ag_faq_2',
        type: 'faq',
        name: 'FAQ Processus & Délais',
        data: {
          title: 'Questions fréquentes',
          items: [
            { question: 'Quel est le délai moyen ?', answer: 'Entre 2 et 4 semaines selon la complexité.' },
            { question: 'Livrez-vous les sources ?', answer: 'Oui, code React/Builder + Design Tokens complets.' }
          ]
        }
      }
    ]
  },
  {
    id: 'tpl_portal_client',
    title: 'ClientVault — Portail Client & Facturation',
    cat: 'app',
    catLabel: 'Application SaaS',
    price: 49,
    priceDisplay: '49 €',
    rating: 4.92,
    clones: 640,
    author: 'NanaSwitch Core',
    verified: true,
    desc: 'Espace client clé-en-main avec authentification, suivi d’avancement des livrables, téléchargement de factures PDF, messagerie intégrée et webhooks BaaS.',
    tags: ['Portail', 'Auth', 'BaaS', 'Factures'],
    thumbType: 'portal',
    primaryColor: '#1d4ed8',
    accentColor: '#06b6d4',
    bgColor: '#f4f7fc',
    routes: ['/login', '/espace-client', '/factures', '/support'],
    appState: { userAuthenticated: true, pendingInvoices: 1, projectProgress: 78 },
    specs: { pages: 4, cols: 'Sidebar + 3 cols', tokens: 'Bleu Royal', responsive: 'Bottom Nav Mobile' },
    blocks: [
      {
        id: 'pt_hero_1',
        type: 'hero',
        name: 'Bienvenue sur votre Portail Client',
        data: {
          title: 'Suivi de votre projet & Factures',
          subtitle: 'Consultez vos livrables validés, réglez vos échéances et échangez avec l’équipe.',
          ctaText: 'Voir mes livrables',
          primaryColor: '#1d4ed8'
        }
      }
    ]
  },
  {
    id: 'tpl_theme_tokens',
    title: 'Royal & Obsidian — Design System Tokens',
    cat: 'theme',
    catLabel: 'Thème & Bento',
    price: 0,
    rating: 4.88,
    clones: 3120,
    author: 'FlexCore Studio',
    verified: true,
    desc: 'Pack complet de variables CSS & Design Tokens : bascule instantanée entre Obsidian Dark, Bleu Royal & Blanc, typographie Plus Jakarta Sans et composants Bento prêts à cloner.',
    tags: ['Tokens', 'Bleu Royal', 'Dark Mode', 'UI Kit'],
    thumbType: 'tokens',
    primaryColor: '#2563eb',
    accentColor: '#a855f7',
    bgColor: '#08080c',
    routes: ['/tokens', '/components'],
    appState: { themeVariant: 'royal', radius: '16px', fontScale: 1 },
    specs: { pages: 2, cols: 'Flex 1-6 cols', tokens: 'Dual Theme Ready', responsive: 'Fluid Clamp' },
    blocks: [
      {
        id: 'tk_hero_1',
        type: 'hero',
        name: 'Royal & Obsidian UI Kit',
        data: {
          title: 'Design System Dual-Theme Haute Précision',
          subtitle: 'Palette harmonisée Obsidian Dark & Bleu Royal avec contrastes WCAG AA.',
          ctaText: 'Appliquer les tokens',
          primaryColor: '#2563eb'
        }
      }
    ]
  },
  {
    id: 'tpl_shop_mini',
    title: 'MonoDrop — Mini-Boutique D2C Express',
    cat: 'site',
    catLabel: 'Site Web',
    price: 19,
    priceDisplay: '19 €',
    rating: 4.8,
    clones: 875,
    author: 'CommerceCraft',
    verified: true,
    desc: 'Boutique mono-produit ou catalogue court avec panier latéral AppState, sélecteur de variantes couleur/taille, avis vérifiés et paiement Mobile Money / Carte.',
    tags: ['E-Commerce', 'Panier AppState', 'D2C', 'Mobile First'],
    thumbType: 'shop',
    primaryColor: '#ec4899',
    accentColor: '#f59e0b',
    bgColor: '#0f172a',
    routes: ['/', '/produit', '/panier', '/suivi'],
    appState: { cartCount: 2, selectedVariant: 'Noir Mat', shippingFreeThreshold: 50 },
    specs: { pages: 4, cols: '2 cols Produit + 3 cols Avis', tokens: 'Minimal Slate', responsive: 'Sticky Buy Bar' },
    blocks: [
      {
        id: 'sh_hero_1',
        type: 'hero',
        name: 'Produit Phare MonoDrop',
        data: {
          title: 'L’essentiel du quotidien, réinventé.',
          subtitle: 'Livraison express 24h • Garantie 2 ans • Paiement sécurisé.',
          ctaText: 'Ajouter au panier',
          primaryColor: '#ec4899'
        }
      }
    ]
  }
];

function formatPriceLabel(item: FlexMarketItem): string {
  if (!item.price || item.price <= 0) return 'Gratuit';
  return item.priceDisplay || `${item.price} €`;
}

function renderWireframeThumbnail(type: FlexMarketItem['thumbType'], primary: string) {
  switch (type) {
    case 'crm':
      return (
        <div className="fm-wire-crm">
          <div className="fm-wire-sidebar">
            <span className="fm-wire-dot" style={{ background: primary }} />
            <span className="fm-wire-bar w-full" />
            <span className="fm-wire-bar w-3/4" />
            <span className="fm-wire-bar w-4/5" />
          </div>
          <div className="fm-wire-main">
            <div className="fm-wire-kpis">
              <div className="fm-wire-kpi" />
              <div className="fm-wire-kpi" />
              <div className="fm-wire-kpi" />
            </div>
            <div className="fm-wire-chart">
              <span style={{ height: '42%', background: primary }} />
              <span style={{ height: '68%', background: primary }} />
              <span style={{ height: '55%', background: primary }} />
              <span style={{ height: '88%', background: primary }} />
              <span style={{ height: '74%', background: primary }} />
            </div>
          </div>
        </div>
      );
    case 'funnel':
      return (
        <div className="fm-wire-funnel">
          <div className="fm-wire-pill" style={{ background: primary }} />
          <div className="fm-wire-video">
            <div className="fm-wire-play" style={{ borderColor: primary }} />
          </div>
          <div className="fm-wire-cta" style={{ background: primary }} />
        </div>
      );
    case 'bento':
      return (
        <div className="fm-wire-bento">
          <div className="fm-wire-b-big" style={{ borderColor: primary }} />
          <div className="fm-wire-b-sm" />
          <div className="fm-wire-b-sm" />
          <div className="fm-wire-b-wide" style={{ background: `${primary}33` }} />
        </div>
      );
    case 'portal':
      return (
        <div className="fm-wire-portal">
          <div className="fm-wire-p-head">
            <span className="fm-wire-avatar" style={{ background: primary }} />
            <span className="fm-wire-bar w-1/2" />
          </div>
          <div className="fm-wire-p-rows">
            <div className="fm-wire-p-row" />
            <div className="fm-wire-p-row" />
            <div className="fm-wire-p-row" />
          </div>
        </div>
      );
    case 'tokens':
      return (
        <div className="fm-wire-tokens">
          <div className="fm-wire-swatches">
            <span style={{ background: '#1d4ed8' }} />
            <span style={{ background: '#6366f1' }} />
            <span style={{ background: '#10b981' }} />
            <span style={{ background: '#08080c' }} />
          </div>
          <div className="fm-wire-type">Aa Bb Cc</div>
        </div>
      );
    case 'shop':
    default:
      return (
        <div className="fm-wire-shop">
          <div className="fm-wire-prod-img" style={{ borderColor: primary }} />
          <div className="fm-wire-prod-info">
            <span className="fm-wire-bar w-4/5" />
            <span className="fm-wire-bar w-1/2" />
            <span className="fm-wire-btn" style={{ background: primary }} />
          </div>
        </div>
      );
  }
}

export const ThemeMarketplaceModal: React.FC<ThemeMarketplaceModalProps> = ({
  isOpen,
  onClose,
  currentProject,
  defaultAuthorName = 'Mon Studio',
  currentUserId,
  currentUserEmail,
  onInstallTheme,
  onNotify,
  installedExtensions = {},
  onToggleExtension,
  onUpdateExtensionSetting,
  isPageMode = false
}) => {
  const [themeMode, setThemeMode] = useState<'dark' | 'royal'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_MODE_KEY);
      return saved === 'royal' ? 'royal' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [activeCat, setActiveCat] = useState<MarketCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  const [customItems, setCustomItems] = useState<FlexMarketItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_ITEMS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [installedIds, setInstalledIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_INSTALLED_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [selectedItem, setSelectedItem] = useState<FlexMarketItem | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewPageId, setPreviewPageId] = useState<string>('');
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [publishSecurityFindings, setPublishSecurityFindings] = useState<SecurityFinding[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [purchasedIds, setPurchasedIds] = useState<string[]>(() => getPurchasedThemeIds());
  const [checkoutTarget, setCheckoutTarget] = useState<
    | { kind: 'theme'; item: FlexMarketItem }
    | { kind: 'extension'; ext: StoreExtensionDefinition }
    | null
  >(null);

  // Formulaire de publication créateur
  const [pubTitle, setPubTitle] = useState(currentProject?.title || 'Mon Template FlexMarket');
  const [pubCat, setPubCat] = useState<'app' | 'funnel' | 'site' | 'theme'>('site');
  const [pubPrice, setPubPrice] = useState<string>('0');
  const [pubDesc, setPubDesc] = useState(
    currentProject?.subtitle || 'Template complet exporté depuis mon Builder FlexContainer avec Design Tokens.'
  );
  const [pubTags, setPubTags] = useState('Flex, Bento, Responsive');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_THEME_MODE_KEY, themeMode);
    } catch {}
  }, [themeMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_INSTALLED_KEY, JSON.stringify(installedIds));
    } catch {}
  }, [installedIds]);

  const [remoteItems, setRemoteItems] = useState<FlexMarketItem[]>([]);
  const [earningsRows, setEarningsRows] = useState<any[]>([]);
  const [sessionUser, setSessionUser] = useState<{ id: string; email: string } | null>(null);

  const effectiveUserId = currentUserId || sessionUser?.id || '';
  const effectiveUserEmail = currentUserEmail || sessionUser?.email || '';

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_ITEMS_KEY, JSON.stringify(customItems));
    } catch {}
  }, [customItems]);

  useEffect(() => {
    if (!isOpen && !isPageMode) return;
    let cancelled = false;
    (async () => {
      let resolvedUid = currentUserId || '';
      try {
        const supa = getSupabaseClient();
        const { data } = await supa.auth.getUser();
        if (!cancelled && data?.user) {
          resolvedUid = resolvedUid || data.user.id;
          setSessionUser({ id: data.user.id, email: data.user.email || '' });
        }
      } catch {}

      try {
        const res = await fetch('/api/marketplace/templates');
        const json = await res.json();
        if (!cancelled && Array.isArray(json?.templates)) {
          const mapped: FlexMarketItem[] = json.templates.map((row: any) => ({
            id: row.id,
            title: row.title,
            cat: (['app', 'funnel', 'site', 'theme'].includes(row.cat) ? row.cat : 'site') as FlexMarketItem['cat'],
            catLabel: row.cat_label || 'Site Web',
            price: Number(row.price_eur || 0),
            priceDisplay: Number(row.price_fcfa || 0) > 0 ? `${Number(row.price_fcfa).toLocaleString('fr-FR')} FCFA` : undefined,
            rating: Number(row.rating || 5),
            clones: Number(row.clones_count || 1),
            authorId: row.author_id || undefined,
            author: row.author_name || 'Mon Studio',
            verified: Boolean(row.verified),
            desc: row.description || '',
            tags: Array.isArray(row.tags) ? row.tags : [],
            thumbType: (row.thumb_type || 'bento') as FlexMarketItem['thumbType'],
            primaryColor: row.primary_color || '#1d4ed8',
            accentColor: row.accent_color || '#6366f1',
            bgColor: row.bg_color || '#08080c',
            routes: Array.isArray(row.routes) ? row.routes : ['/'],
            appState: row.app_state || {},
            specs: row.specs || { pages: 1, cols: '1 à 4 cols Flex', tokens: 'Custom', responsive: '100% Mobile' },
            blocks: Array.isArray(row.blocks) ? row.blocks : [],
            pages: Array.isArray(row.app_state?.pages) ? row.app_state.pages : undefined,
            stepsData: row.app_state?.stepsData && typeof row.app_state.stepsData === 'object' ? row.app_state.stepsData : undefined,
            themeMeta: row.app_state?.themeMeta && typeof row.app_state.themeMeta === 'object' ? row.app_state.themeMeta : undefined,
            isUserPublished: true
          }));
          setRemoteItems(mapped);
        }
      } catch {}
      try {
        const qParam = resolvedUid
          ? `authorId=${encodeURIComponent(resolvedUid)}`
          : `authorName=${encodeURIComponent(defaultAuthorName || 'Mon Studio')}`;
        const resE = await fetch(`/api/marketplace/earnings?${qParam}`);
        const jsonE = await resE.json();
        if (!cancelled && Array.isArray(jsonE?.purchases)) {
          setEarningsRows(jsonE.purchases);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isPageMode, defaultAuthorName, currentUserId]);

  // Fusionner tous les templates FlexMarket Pro + créations distantes/locales + kits complets PRESET_THEME_KITS
  const allItems = useMemo<FlexMarketItem[]>(() => {
    const legacyThemes = listMarketplaceThemes();
    const mappedLegacy: FlexMarketItem[] = legacyThemes
      .filter((t) => !INITIAL_MARKET_ITEMS.some((i) => i.id === t.id))
      .map((t) => {
        const lowerCat = (t.category || '').toLowerCase();
        const cat: FlexMarketItem['cat'] = lowerCat.includes('funnel')
          ? 'funnel'
          : lowerCat.includes('app') || lowerCat.includes('saas')
          ? 'app'
          : lowerCat.includes('thème') || lowerCat.includes('theme')
          ? 'theme'
          : 'site';
        const isOfficialKit = (t.authorName || '').toLowerCase().includes('nanaswitch');
        return {
          id: t.id,
          title: t.name,
          cat,
          catLabel: CAT_LABELS[cat],
          price: t.price > 0 ? Math.round(t.price / 655) || 19 : 0,
          priceDisplay: t.price > 0 ? `${t.price.toLocaleString('fr-FR')} FCFA` : undefined,
          rating: t.rating || 4.8,
          clones: t.salesCount || 42,
          author: t.authorName || 'NaNaSwitch Official',
          verified: true,
          desc: t.description || 'Kit de pages complet prêt à être cloné dans le Builder.',
          tags: [t.badge || 'Kit Pro', t.category || 'Site Web'],
          thumbType: cat === 'funnel' ? 'funnel' : cat === 'app' ? 'crm' : 'bento',
          primaryColor: t.themeMeta?.primaryColor || '#2563eb',
          accentColor: t.themeMeta?.accentColor || '#6366f1',
          bgColor: t.themeMeta?.bgColor || '#0f172a',
          routes: (t.pages || []).map((p) => `/${p.id}`),
          appState: { kitId: t.id },
          specs: {
            pages: (t.pages || []).length || 1,
            cols: '1 à 4 cols Flex',
            tokens: t.themeMeta?.designPreset || 'Custom Kit',
            responsive: '100% Mobile'
          },
          blocks: Object.values(t.stepsData || {}).flat(),
          pages: t.pages,
          stepsData: t.stepsData,
          themeMeta: t.themeMeta,
          isUserPublished: !isOfficialKit
        };
      });

    const taggedCustom = customItems.map((c) => ({ ...c, isUserPublished: true }));
    const mergedMap = new Map<string, FlexMarketItem>();
    [...remoteItems, ...taggedCustom, ...mappedLegacy, ...INITIAL_MARKET_ITEMS].forEach((item) => {
      if (!mergedMap.has(item.id)) mergedMap.set(item.id, item);
    });
    return Array.from(mergedMap.values());
  }, [remoteItems, customItems]);

  const filteredItems = useMemo(() => {
    if (activeCat === 'extensions' || activeCat === 'earnings') return [];
    const q = searchQuery.trim().toLowerCase();
    const list = allItems.filter((item) => {
      if (activeCat !== 'all' && item.cat !== activeCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'free') {
        if (a.price === 0 && b.price !== 0) return -1;
        if (a.price !== 0 && b.price === 0) return 1;
        return b.clones - a.clones;
      }
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'rating') return b.rating - a.rating;
      return b.clones - a.clones;
    });
  }, [allItems, activeCat, searchQuery, sortBy]);

  const installedItems = useMemo(
    () => allItems.filter((item) => installedIds.includes(item.id)),
    [allItems, installedIds]
  );

  const buildThemePayloadForBuilder = (
    item: FlexMarketItem
  ): MarketplaceThemeItem & { themeKit?: any } => {
    const hasFullPages =
      Array.isArray(item.pages) &&
      item.pages.length > 0 &&
      item.stepsData &&
      Object.keys(item.stepsData).length > 0;

    const pages: ExportablePage[] = hasFullPages
      ? item.pages!
      : (item.routes.length > 0 ? item.routes : ['/']).map((route, idx) => {
          const cleanId =
            route.replace(/^\//, '').replace(/[^a-zA-Z0-9_-]+/g, '_') ||
            (idx === 0 ? 'home' : `page_${idx + 1}`);
          const label =
            cleanId === 'home'
              ? 'Accueil'
              : cleanId.charAt(0).toUpperCase() + cleanId.slice(1).replace(/_/g, ' ');
          return {
            id: cleanId,
            name: label,
            slug: cleanId,
            isCustom: idx > 0
          };
        });

    const navLinks = pages.map((p) => ({
      id: `nav_${p.id}`,
      label: p.name,
      href: `#page-${p.id}`
    }));

    const sharedHeader: ExportableBlock = {
      id: `${item.id}_hdr`,
      type: 'header',
      name: 'Navigation Principale',
      data: {
        brandName: item.title.split('—')[0].trim(),
        links: navLinks,
        ctaText: item.cat === 'app' ? 'Ouvrir l’App' : 'Démarrer',
        ctaHref: `#page-${pages[pages.length - 1]?.id || 'home'}`
      }
    };

    const sharedFooter: ExportableBlock = {
      id: `${item.id}_ftr`,
      type: 'footer',
      name: 'Pied de Page',
      data: {
        brandName: item.title.split('—')[0].trim(),
        tagline: item.desc,
        links: navLinks,
        copyright: `© ${new Date().getFullYear()} ${item.title.split('—')[0].trim()} — Propulsé par NaNaSwitch`
      }
    };

    const stepsData: Record<string, ExportableBlock[]> = {};
    if (hasFullPages) {
      pages.forEach((p) => {
        stepsData[p.id] = item.stepsData![p.id] || [];
      });
    } else {
      pages.forEach((p, idx) => {
        if (idx === 0) {
          stepsData[p.id] = [
            sharedHeader,
            ...item.blocks,
            {
              id: `${item.id}_${p.id}_pricing`,
              type: 'pricing',
              name: 'Offres & Tarifs',
              data: {
                title: 'Des formules claires pour passer à l’action',
                plans: [
                  {
                    name: 'Starter',
                    price: '29 € / mois',
                    features: ['Accès complet', 'Support prioritaire', 'Mises à jour incluses'],
                    ctaText: 'Choisir Starter'
                  },
                  {
                    name: 'Pro Studio',
                    price: '79 € / mois',
                    highlighted: true,
                    features: ['Multi-utilisateurs', 'Automatisations IA', 'Accompagnement dédié'],
                    ctaText: 'Choisir Pro Studio'
                  }
                ]
              }
            },
            {
              id: `${item.id}_${p.id}_faq`,
              type: 'faq',
              name: 'Questions Fréquentes',
              data: {
                title: 'Questions fréquentes',
                items: [
                  {
                    question: 'Le site est-il prêt pour mobile et desktop ?',
                    answer: 'Oui, toutes les pages et grilles s’adaptent automatiquement à chaque écran.'
                  },
                  {
                    question: 'Puis-je personnaliser les textes et paiements ?',
                    answer: 'Oui, chaque bloc est modifiable en direct dans le Builder avec Mobile Money et Carte.'
                  }
                ]
              }
            },
            sharedFooter
          ];
        } else {
          stepsData[p.id] = [
            sharedHeader,
            {
              id: `${item.id}_${p.id}_hero`,
              type: 'hero',
              name: p.name,
              data: {
                title: `${p.name} — ${item.title.split('—')[0].trim()}`,
                subtitle: item.desc,
                ctaText: 'Passer à l’action',
                primaryColor: item.primaryColor
              }
            },
            {
              id: `${item.id}_${p.id}_feat`,
              type: 'features',
              name: `Points clés ${p.name}`,
              data: {
                title: `Ce que vous obtenez dans ${p.name}`,
                items: [
                  { title: 'Expérience fluide', description: 'Navigation instantanée et interface haute conversion.' },
                  { title: 'Données synchronisées', description: 'Connecté à votre espace et à vos paiements.' },
                  { title: 'Support 7j/7', description: 'Accompagnement dédié pour vos clients.' }
                ]
              }
            },
            sharedFooter
          ];
        }
      });
    }

    const themeMeta = {
      ...(item.themeMeta || {}),
      title: item.title,
      subtitle: item.desc,
      primaryColor: item.primaryColor,
      accentColor: item.accentColor,
      bgColor: item.bgColor
    };

    const settings = {
      funnelTitle: item.title,
      funnelSubtitle: item.desc,
      primaryColor: item.primaryColor,
      accentColor: item.accentColor,
      bgColor: item.bgColor,
      appState: item.appState,
      routes: item.routes
    };

    return {
      id: item.id,
      name: item.title,
      category: item.catLabel,
      description: item.desc,
      price: item.price,
      commissionRate: PLATFORM_COMMISSION_RATE,
      authorName: item.author,
      badge: item.tags[0] || item.catLabel,
      previewGradient: `linear-gradient(135deg, ${item.primaryColor}, ${item.accentColor})`,
      status: 'approved',
      salesCount: item.clones,
      rating: item.rating,
      createdAt: new Date().toISOString(),
      themeMeta,
      pages,
      stepsData,
      themeKit: {
        id: item.id,
        name: item.title,
        settings,
        pages,
        stepsData
      }
    };
  };

  const livePreviewPayload = useMemo(() => {
    if (!selectedItem) return null;
    return buildThemePayloadForBuilder(selectedItem);
  }, [selectedItem]);

  const livePreviewHtml = useMemo(() => {
    if (!selectedItem || !livePreviewPayload) return '';
    return generateStandaloneSiteHtml(
      {
        title: selectedItem.title,
        subtitle: selectedItem.desc,
        primaryColor: selectedItem.primaryColor,
        accentColor: selectedItem.accentColor,
        bgColor: selectedItem.bgColor,
        surfaceColor: livePreviewPayload.themeMeta?.surfaceColor,
        textColor: livePreviewPayload.themeMeta?.textColor,
        mutedColor: livePreviewPayload.themeMeta?.mutedColor,
        designPreset: livePreviewPayload.themeMeta?.designPreset,
        pages: livePreviewPayload.pages,
        stepsData: livePreviewPayload.stepsData
      },
      previewPageId ? { singlePageId: previewPageId } : undefined
    );
  }, [selectedItem, livePreviewPayload, previewPageId]);

  if (!isOpen && !isPageMode) return null;

  const notify = (msg: string) => {
    if (onNotify) onNotify(msg);
  };

  const handleDeletePublishedItem = async (item: FlexMarketItem) => {
    setCustomItems((prev) => prev.filter((c) => c.id !== item.id));
    setRemoteItems((prev) => prev.filter((r) => r.id !== item.id));
    try {
      const raw = localStorage.getItem('nana_theme_marketplace_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          localStorage.setItem(
            'nana_theme_marketplace_v1',
            JSON.stringify(parsed.filter((t: any) => t?.id !== item.id && t?.name !== item.title))
          );
        }
      }
    } catch {}
    try {
      await fetch(`/api/marketplace/templates/${encodeURIComponent(item.id)}`, {
        method: 'DELETE'
      });
    } catch {}
    if (selectedItem?.id === item.id) {
      setSelectedItem(null);
      setIsFullscreenPreview(false);
    }
    notify(`🗑️ "${item.title}" supprimé de FlexMarket.`);
  };

  const getItemAmountFcfa = (item: FlexMarketItem): number => {
    if (!item.price || item.price <= 0) return 0;
    if (item.priceDisplay && item.priceDisplay.toUpperCase().includes('FCFA')) {
      const numeric = Number(item.priceDisplay.replace(/[^\d]/g, ''));
      if (numeric > 0) return numeric;
    }
    return Math.round(item.price * 655);
  };

  const finalizeCloneItem = (item: FlexMarketItem) => {
    setInstalledIds((prev) => (prev.includes(item.id) ? prev : [item.id, ...prev]));
    setPurchasedIds((prev) => (prev.includes(item.id) ? prev : [item.id, ...prev]));
    try {
      purchaseOrActivateMarketplaceTheme(item.id);
    } catch {}
    const payload = buildThemePayloadForBuilder(item);
    onInstallTheme(payload);
    notify(`🚀 "${item.title}" activé et cloné dans votre Builder (${payload.pages.length} pages) !`);
    setSelectedItem(null);
  };

  const handleCloneItem = (item: FlexMarketItem) => {
    const isPaid = item.price > 0;
    const isPurchased = purchasedIds.includes(item.id);
    if (isPaid && !isPurchased) {
      setCheckoutTarget({ kind: 'theme', item });
      return;
    }
    finalizeCloneItem(item);
  };

  const handleCopyJson = async (item: FlexMarketItem) => {
    const json = JSON.stringify(
      {
        id: item.id,
        title: item.title,
        category: item.cat,
        routes: item.routes,
        appState: item.appState,
        tokens: {
          primaryColor: item.primaryColor,
          accentColor: item.accentColor,
          bgColor: item.bgColor
        },
        blocks: item.blocks
      },
      null,
      2
    );
    try {
      await navigator.clipboard.writeText(json);
      setCopiedId(item.id);
      notify('📋 JSON Builder copié dans le presse-papiers !');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      notify('Impossible de copier automatiquement le JSON.');
    }
  };

  const handlePublishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubTitle.trim()) return;
    const priceNum = Math.max(0, Number(pubPrice) || 0);
    const parsedTags = pubTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);

    const newItem: FlexMarketItem = {
      id: `custom_${Date.now()}`,
      title: pubTitle.trim(),
      cat: pubCat,
      catLabel: CAT_LABELS[pubCat],
      price: priceNum,
      priceDisplay: priceNum > 0 ? `${priceNum} €` : undefined,
      rating: 5.0,
      clones: 1,
      author: defaultAuthorName || 'Mon Studio',
      verified: true,
      desc: pubDesc.trim() || 'Template publié depuis le Builder FlexMarket Pro.',
      tags: parsedTags.length > 0 ? parsedTags : ['Custom', 'Flex'],
      thumbType: pubCat === 'funnel' ? 'funnel' : pubCat === 'app' ? 'crm' : pubCat === 'theme' ? 'tokens' : 'bento',
      primaryColor: currentProject?.primaryColor || '#1d4ed8',
      accentColor: currentProject?.accentColor || '#6366f1',
      bgColor: currentProject?.bgColor || '#08080c',
      routes: (currentProject?.pages || []).length
        ? (currentProject.pages || []).map((p) => `/${p.id}`)
        : ['/'],
      appState: {
        publishedFrom: 'FlexBuilder',
        author: defaultAuthorName,
        pages: currentProject?.pages || [{ id: 'home', name: 'Accueil' }],
        stepsData: currentProject?.stepsData || {},
        themeMeta: {
          title: pubTitle.trim(),
          subtitle: pubDesc.trim(),
          primaryColor: currentProject?.primaryColor || '#1d4ed8',
          accentColor: currentProject?.accentColor || '#6366f1',
          bgColor: currentProject?.bgColor || '#08080c'
        }
      },
      specs: {
        pages: (currentProject?.pages || []).length || 1,
        cols: '1 à 4 cols Flex',
        tokens: 'Custom',
        responsive: '100% Mobile'
      },
      blocks: Object.values(currentProject?.stepsData || {}).flat(),
      pages: (currentProject?.pages || [{ id: 'home', name: 'Accueil' }]) as ExportablePage[],
      stepsData: currentProject?.stepsData || {},
      themeMeta: {
        title: pubTitle.trim(),
        subtitle: pubDesc.trim(),
        primaryColor: currentProject?.primaryColor || '#1d4ed8',
        accentColor: currentProject?.accentColor || '#6366f1',
        bgColor: currentProject?.bgColor || '#08080c'
      },
      isUserPublished: true
    };

    // Scan de sécurité SAST avant soumission Marketplace
    const securityReport = scanBuilderProjectSecurity(
      currentProject?.stepsData || {},
      newItem.appState,
      {}
    );
    if (!securityReport.safe) {
      setPublishSecurityFindings(securityReport.findings);
      notify(`🛡️ Publication refusée : ${securityReport.findings.length} faille(s) détectée(s).`);
      return;
    }
    setPublishSecurityFindings([]);

    setCustomItems((prev) => [newItem, ...prev]);
    try {
      submitMarketplaceTheme({
        name: newItem.title,
        category: newItem.catLabel,
        description: newItem.desc,
        price: newItem.price,
        authorName: newItem.author,
        themeMeta: {
          title: newItem.title,
          subtitle: newItem.desc,
          primaryColor: newItem.primaryColor,
          accentColor: newItem.accentColor,
          bgColor: newItem.bgColor
        },
        pages: (currentProject?.pages || [{ id: 'home', name: 'Accueil' }]) as ExportablePage[],
        stepsData: currentProject?.stepsData || {}
      });
    } catch {}

    fetch('/api/marketplace/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newItem,
        authorId: effectiveUserId || undefined,
        priceFcfa: newItem.price > 0 ? Math.round(newItem.price * 655) : 0
      })
    }).catch(() => {});

    setIsPublishOpen(false);
    setActiveCat('all');
    notify(`🎉 "${newItem.title}" publié sur FlexMarket Pro !`);
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      className={
        isPageMode
          ? 'flexmarket-overlay w-full min-h-screen flex flex-col'
          : 'flexmarket-overlay fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-md'
      }
      role={isPageMode ? 'main' : 'dialog'}
      aria-modal={isPageMode ? undefined : true}
      aria-label="FlexMarket Pro — App Store"
    >
      <style>{`
        .flexmarket-root {
          --bg: #08080c;
          --surface: #111118;
          --surface-2: #171722;
          --border: rgba(255, 255, 255, 0.08);
          --border-strong: rgba(255, 255, 255, 0.16);
          --text: #f4f4f8;
          --muted: #9ca3af;
          --accent: #6366f1;
          --accent-2: #3b82f6;
          --accent-glow: rgba(99, 102, 241, 0.16);
          --success: #10b981;
          --card-shadow: 0 18px 40px -18px rgba(0, 0, 0, 0.65);
          background: var(--bg);
          color: var(--text);
          font-family: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif;
        }
        .flexmarket-root[data-theme="royal"] {
          --bg: #f4f7fc;
          --surface: #ffffff;
          --surface-2: #eef3fb;
          --border: rgba(29, 78, 216, 0.13);
          --border-strong: rgba(29, 78, 216, 0.28);
          --text: #0f172a;
          --muted: #475569;
          --accent: #1d4ed8;
          --accent-2: #2563eb;
          --accent-glow: rgba(29, 78, 216, 0.12);
          --success: #059669;
          --card-shadow: 0 14px 30px -14px rgba(29, 78, 216, 0.18);
        }
        .fm-surface { background: var(--surface); border-color: var(--border); }
        .fm-surface-2 { background: var(--surface-2); border-color: var(--border); }
        .fm-muted { color: var(--muted); }
        .fm-btn-primary {
          background: linear-gradient(135deg, var(--accent), var(--accent-2));
          color: #ffffff;
          box-shadow: 0 6px 20px -6px var(--accent-glow);
        }
        .fm-btn-primary:hover { filter: brightness(1.08); }
        .fm-btn-ghost {
          background: var(--surface-2);
          border: 1px solid var(--border);
          color: var(--text);
        }
        .fm-btn-ghost:hover { border-color: var(--border-strong); }
        .market-card {
          position: relative;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 18px;
          overflow: hidden;
          transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
          box-shadow: var(--card-shadow);
        }
        .market-card::before {
          content: '';
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: radial-gradient(360px circle at var(--mx, 50%) var(--my, 50%), var(--accent-glow), transparent 65%);
          opacity: 0;
          transition: opacity 0.25s ease;
        }
        .market-card:hover {
          transform: translateY(-3px);
          border-color: var(--border-strong);
        }
        .market-card:hover::before { opacity: 1; }

        /* Wireframe Thumbnails */
        .fm-thumb-box {
          height: 156px;
          background: var(--surface-2);
          border-bottom: 1px solid var(--border);
          padding: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
        }
        .fm-wire-crm { width: 100%; height: 100%; display: grid; grid-template-columns: 44px 1fr; gap: 10px; }
        .fm-wire-sidebar { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 8px 6px; display: flex; flex-direction: column; gap: 6px; }
        .fm-wire-dot { width: 12px; height: 12px; border-radius: 4px; margin-bottom: 4px; }
        .fm-wire-bar { display: block; height: 5px; border-radius: 99px; background: var(--border-strong); }
        .fm-wire-main { display: flex; flex-direction: column; gap: 8px; }
        .fm-wire-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .fm-wire-kpi { height: 26px; border-radius: 8px; background: var(--surface); border: 1px solid var(--border); }
        .fm-wire-chart { flex: 1; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 10px; display: flex; align-items: flex-end; gap: 8px; }
        .fm-wire-chart span { flex: 1; border-radius: 4px 4px 2px 2px; opacity: 0.85; }

        .fm-wire-funnel { width: 78%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 8px; }
        .fm-wire-pill { width: 45%; height: 8px; border-radius: 99px; opacity: 0.85; }
        .fm-wire-video { width: 100%; flex: 1; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; display: flex; align-items: center; justify-content: center; }
        .fm-wire-play { width: 28px; height: 28px; border-radius: 99px; border: 2px solid; }
        .fm-wire-cta { width: 66%; height: 18px; border-radius: 8px; }

        .fm-wire-bento { width: 100%; height: 100%; display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: 1fr 1fr; gap: 8px; }
        .fm-wire-b-big { grid-column: span 2; background: var(--surface); border: 1.5px solid; border-radius: 10px; }
        .fm-wire-b-sm { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; }
        .fm-wire-b-wide { grid-column: span 2; border: 1px solid var(--border); border-radius: 10px; }

        .fm-wire-portal { width: 100%; height: 100%; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
        .fm-wire-p-head { display: flex; align-items: center; gap: 8px; }
        .fm-wire-avatar { width: 20px; height: 20px; border-radius: 99px; }
        .fm-wire-p-rows { display: flex; flex-direction: column; gap: 6px; flex: 1; }
        .fm-wire-p-row { flex: 1; border-radius: 6px; background: var(--surface-2); border: 1px solid var(--border); }

        .fm-wire-tokens { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; }
        .fm-wire-swatches { display: flex; gap: 10px; }
        .fm-wire-swatches span { width: 26px; height: 26px; border-radius: 8px; border: 1px solid var(--border-strong); }
        .fm-wire-type { font-size: 20px; font-weight: 800; letter-spacing: -0.03em; opacity: 0.8; }

        .fm-wire-shop { width: 100%; height: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: center; }
        .fm-wire-prod-img { height: 100%; background: var(--surface); border: 1.5px solid; border-radius: 12px; }
        .fm-wire-prod-info { display: flex; flex-direction: column; gap: 8px; }
        .fm-wire-btn { height: 20px; width: 85%; border-radius: 6px; margin-top: 4px; }
      `}</style>

      <div
        data-theme={themeMode}
        className={
          isPageMode
            ? 'flexmarket-root relative w-full min-h-screen flex flex-col'
            : 'flexmarket-root relative w-full max-w-[1380px] h-[94vh] rounded-2xl border overflow-hidden flex flex-col shadow-2xl'
        }
        style={{ borderColor: 'var(--border)' }}
      >
        {/* HEADER */}
        <header
          className="shrink-0 px-3 sm:px-6 py-3 border-b flex flex-wrap items-center justify-between gap-2.5"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-white shadow-md"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}
            >
              <Layers className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-base tracking-tight">FlexMarket Pro</span>
                <span
                  className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md border"
                  style={{
                    background: 'var(--accent-glow)',
                    color: 'var(--accent-2)',
                    borderColor: 'var(--border-strong)'
                  }}
                >
                  App Store
                </span>
              </div>
              <p className="text-[11px] fm-muted hidden sm:block">
                Apps SaaS, Funnels, Sites Bento &amp; Design Tokens
              </p>
            </div>
          </div>

          {/* Search Bar */}
          <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 sm:max-w-md relative">
            <Search className="w-4 h-4 fm-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher une app, un funnel, un thème, un tag..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border outline-none transition"
              style={{
                background: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--text)'
              }}
            />
          </div>

          {/* Right Actions */}
          <div className="order-2 sm:order-3 flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setThemeMode((m) => (m === 'dark' ? 'royal' : 'dark'))}
              className="fm-btn-ghost px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
              title="Basculer entre Thème Sombre et Bleu Royal & Blanc"
            >
              {themeMode === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden md:inline">Bleu Royal</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-blue-700" />
                  <span className="hidden md:inline">Thème Sombre</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsPublishOpen(true)}
              className="fm-btn-ghost px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Publier</span>
            </button>

            <button
              type="button"
              onClick={() => setIsLibraryOpen(true)}
              className="fm-btn-primary px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              <span>Installés ({installedItems.length})</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="fm-btn-ghost p-1.5 rounded-xl transition"
              aria-label="Fermer le Marketplace"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
          {/* HERO BANNER */}
          <section
            className="rounded-2xl border p-4 sm:p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
            style={{
              background:
                themeMode === 'royal'
                  ? 'linear-gradient(135deg, #ffffff 0%, #e0ebff 100%)'
                  : 'linear-gradient(135deg, #11111b 0%, #1a1b31 100%)',
              borderColor: 'var(--border-strong)'
            }}
          >
            <div className="space-y-2 max-w-2xl">
              <div
                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border"
                style={{
                  background: 'var(--accent-glow)',
                  color: 'var(--accent-2)',
                  borderColor: 'var(--border-strong)'
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Marketplace Officiel • Builder FlexContainer
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
                Clonez des Apps, Funnels &amp; Sites complets en 1 clic.
              </h2>
              <p className="text-xs sm:text-sm fm-muted leading-relaxed">
                Chaque template inclut ses grilles FlexContainer 1–6 colonnes, ses variables AppState, ses routes et son Design System compatible Dark &amp; Bleu Royal.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full lg:w-auto shrink-0">
              <div className="fm-surface border rounded-xl px-3 py-2.5 text-center">
                <div className="text-base sm:text-lg font-extrabold">{allItems.length}</div>
                <div className="text-[10px] sm:text-[11px] fm-muted font-medium">Templates</div>
              </div>
              <div className="fm-surface border rounded-xl px-3 py-2.5 text-center">
                <div className="text-base sm:text-lg font-extrabold">100%</div>
                <div className="text-[10px] sm:text-[11px] fm-muted font-medium">Flex &amp; Bento</div>
              </div>
              <div className="fm-surface border rounded-xl px-3 py-2.5 text-center">
                <div className="text-base sm:text-lg font-extrabold">4.9★</div>
                <div className="text-[10px] sm:text-[11px] fm-muted font-medium">Note moyenne</div>
              </div>
            </div>
          </section>

          {/* FILTER & SORT BAR */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: 'Tous' },
                  { id: 'app', label: 'Applications SaaS' },
                  { id: 'funnel', label: 'Funnels' },
                  { id: 'site', label: 'Sites Web' },
                  { id: 'theme', label: 'Thèmes & Bento' },
                  { id: 'extensions', label: `Extensions (${STORE_EXTENSIONS_CATALOG.length})` },
                  { id: 'earnings', label: `Revenus (${CREATOR_SHARE_PERCENT}%)` }
                ] as { id: MarketCategory; label: string }[]
              ).map((cat) => {
                const active = activeCat === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCat(cat.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                      active ? 'fm-btn-primary border-transparent' : 'fm-btn-ghost'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {activeCat !== 'extensions' && activeCat !== 'earnings' && (
              <div className="flex items-center gap-2 self-start md:self-auto">
                <span className="text-xs fm-muted">Trier :</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-xl border outline-none"
                  style={{
                    background: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)'
                  }}
                >
                  <option value="popular">Les plus clonés</option>
                  <option value="free">Gratuits d&apos;abord</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="rating">Mieux notés</option>
                </select>
              </div>
            )}
          </div>

          {/* CREATOR EARNINGS VIEW (86% CREATOR / 14% PLATFORM) */}
          {activeCat === 'earnings' ? (
            (() => {
              const totalGross = earningsRows.reduce((s, r) => s + Number(r.amount_fcfa || 0), 0);
              const totalCreator = earningsRows.reduce((s, r) => s + Number(r.creator_share_fcfa || 0), 0);
              const totalPlatform = earningsRows.reduce((s, r) => s + Number(r.platform_fee_fcfa || 0), 0);
              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="fm-surface border rounded-2xl p-4">
                      <div className="text-[11px] fm-muted font-bold uppercase">Ventes Brutes</div>
                      <div className="text-xl font-extrabold mt-1">{totalGross.toLocaleString('fr-FR')} FCFA</div>
                    </div>
                    <div className="fm-surface border rounded-2xl p-4">
                      <div className="text-[11px] fm-muted font-bold uppercase">Part Créateur ({CREATOR_SHARE_PERCENT}%)</div>
                      <div className="text-xl font-extrabold mt-1" style={{ color: 'var(--success)' }}>
                        {totalCreator.toLocaleString('fr-FR')} FCFA
                      </div>
                    </div>
                    <div className="fm-surface border rounded-2xl p-4">
                      <div className="text-[11px] fm-muted font-bold uppercase">Commission Plateforme ({PLATFORM_COMMISSION_PERCENT}%)</div>
                      <div className="text-xl font-extrabold mt-1">{totalPlatform.toLocaleString('fr-FR')} FCFA</div>
                    </div>
                    <div className="fm-surface border rounded-2xl p-4">
                      <div className="text-[11px] fm-muted font-bold uppercase">Transactions</div>
                      <div className="text-xl font-extrabold mt-1">{earningsRows.length}</div>
                    </div>
                  </div>

                  <div className="fm-surface border rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
                      <h3 className="font-bold text-sm">Historique des ventes &amp; reversements ({defaultAuthorName})</h3>
                      <span className="text-xs fm-muted">Synchronisé Supabase</span>
                    </div>
                    {earningsRows.length === 0 ? (
                      <div className="p-8 text-center text-xs fm-muted">
                        Aucune vente enregistrée pour le moment. Publiez un template payant via « + Publier » pour encaisser {CREATOR_SHARE_PERCENT}% sur chaque vente via UltimateCheckout.
                      </div>
                    ) : (
                      <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                        {earningsRows.map((row, idx) => (
                          <div key={row.id || idx} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <div className="font-bold">{row.template_title || row.template_id}</div>
                              <div className="fm-muted text-[11px]">
                                {row.payment_provider || 'UltimateCheckout'} • {row.created_at ? new Date(row.created_at).toLocaleDateString('fr-FR') : 'Aujourd’hui'}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-extrabold" style={{ color: 'var(--success)' }}>
                                +{Number(row.creator_share_fcfa || 0).toLocaleString('fr-FR')} FCFA
                              </div>
                              <div className="fm-muted text-[10px]">
                                Brut : {Number(row.amount_fcfa || 0).toLocaleString('fr-FR')} FCFA
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          ) : activeCat === 'extensions' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {STORE_EXTENSIONS_CATALOG.map((ext) => {
                const isEnabled = Boolean(installedExtensions?.[ext.id]?.enabled);
                const isPaidExt = ext.pricingTier !== 'free' && (ext.priceFcfa || 0) > 0;
                const isUnlocked = !isPaidExt || Boolean(installedExtensions?.[ext.id]?.unlocked);
                return (
                  <div key={ext.id} className="market-card p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1"
                          style={{
                            background: 'var(--accent-glow)',
                            color: 'var(--accent-2)',
                            borderColor: 'var(--border-strong)'
                          }}
                        >
                          <Puzzle className="w-3 h-3" />
                          {ext.category || 'Extension'}
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: isEnabled ? 'var(--success)' : 'var(--muted)' }}>
                          {isEnabled ? 'Activée' : isPaidExt && !isUnlocked ? `${(ext.priceFcfa || 5000).toLocaleString('fr-FR')} FCFA` : 'Inactive'}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm">{ext.name}</h3>
                      <p className="text-xs fm-muted leading-relaxed">{ext.description}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                      <span className="text-[11px] fm-muted">
                        {isPaidExt ? (isUnlocked ? 'Débloquée' : 'Module Pro') : 'Gratuit'}
                      </span>
                      {onToggleExtension && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isPaidExt && !isUnlocked && !isEnabled) {
                              setCheckoutTarget({ kind: 'extension', ext });
                              return;
                            }
                            onToggleExtension(ext, !isEnabled);
                            if (onUpdateExtensionSetting && !isEnabled && ext.defaultSettings) {
                              Object.entries(ext.defaultSettings).forEach(([k, v]) =>
                                onUpdateExtensionSetting(ext.id, k, v)
                              );
                            }
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition inline-flex items-center gap-1 ${
                            isEnabled ? 'fm-btn-ghost' : 'fm-btn-primary'
                          }`}
                        >
                          {isEnabled ? (
                            'Désactiver'
                          ) : isPaidExt && !isUnlocked ? (
                            <>
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>Acheter &amp; Activer</span>
                            </>
                          ) : (
                            'Activer'
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="fm-surface border rounded-2xl p-10 text-center space-y-2">
              <p className="font-bold text-sm">Aucun template trouvé</p>
              <p className="text-xs fm-muted">
                Essayez un autre mot-clé ou réinitialisez vos filtres.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCat('all');
                }}
                className="fm-btn-primary px-4 py-1.5 rounded-xl text-xs font-bold mt-2"
              >
                Tout afficher
              </button>
            </div>
          ) : (
            /* MARKET GRID */
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredItems.map((item) => {
                const isInstalled = installedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="market-card flex flex-col justify-between"
                    onMouseMove={handleCardMouseMove}
                  >
                    <div>
                      {/* Wireframe Thumbnail */}
                      <div
                        className="fm-thumb-box cursor-pointer"
                        onClick={() => setSelectedItem(item)}
                      >
                        {renderWireframeThumbnail(item.thumbType, item.primaryColor)}

                        <span
                          className="absolute top-2.5 left-2.5 text-[10px] font-bold px-2 py-0.5 rounded-full border backdrop-blur-sm"
                          style={{
                            background: 'var(--surface)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text)'
                          }}
                        >
                          {item.catLabel}
                        </span>

                        <span
                          className="absolute top-2.5 right-2.5 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full"
                          style={{
                            background: item.price === 0 ? 'var(--success)' : 'var(--accent)',
                            color: '#ffffff'
                          }}
                        >
                          {formatPriceLabel(item)}
                        </span>
                      </div>

                      {/* Card Body */}
                      <div className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className="font-bold text-sm leading-snug cursor-pointer hover:underline"
                            onClick={() => setSelectedItem(item)}
                          >
                            {item.title}
                          </h3>
                        </div>

                        <p className="text-xs fm-muted line-clamp-2 leading-relaxed">
                          {item.desc}
                        </p>

                        <div className="flex flex-wrap gap-1.5">
                          {item.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-md border"
                              style={{
                                background: 'var(--surface-2)',
                                borderColor: 'var(--border)',
                                color: 'var(--muted)'
                              }}
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div
                      className="px-4 py-3 border-t flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-2 text-[11px] fm-muted min-w-0">
                        <span className="truncate font-semibold" style={{ color: 'var(--text)' }}>
                          {item.author}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-amber-400 font-bold shrink-0">
                          <Star className="w-3 h-3 fill-amber-400" />
                          {item.rating}
                        </span>
                        <span className="shrink-0 hidden sm:inline">• {item.clones} clones</span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.isUserPublished && (
                          <button
                            type="button"
                            onClick={() => handleDeletePublishedItem(item)}
                            title="Supprimer ce site publié"
                            className="p-1.5 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-500/15 border border-red-500/30 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewDevice('desktop');
                            setPreviewPageId('');
                            setIsFullscreenPreview(false);
                            setSelectedItem(item);
                          }}
                          className="fm-btn-ghost px-2.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          Aperçu
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCloneItem(item)}
                          className="fm-btn-primary px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1"
                        >
                          {item.price > 0 && !purchasedIds.includes(item.id) ? (
                            <>
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>Acheter</span>
                            </>
                          ) : isInstalled ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Cloner</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>Cloner</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* DETAIL & CLONE MODAL — LIVE MULTI-PAGE PREVIEW */}
        {selectedItem && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm"
            onClick={() => {
              setSelectedItem(null);
              setIsFullscreenPreview(false);
            }}
          >
            <div
              className={`fm-surface border w-full rounded-2xl overflow-hidden flex flex-col shadow-2xl transition-all ${
                isFullscreenPreview ? 'max-w-[98vw] h-[95vh]' : 'max-w-6xl max-h-[92vh]'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="px-4 sm:px-6 py-3 border-b flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                      style={{ background: 'var(--accent-glow)', color: 'var(--accent-2)' }}
                    >
                      {selectedItem.catLabel}
                    </span>
                    <span className="text-xs fm-muted">par {selectedItem.author}</span>
                    <span className="text-xs font-bold text-amber-400 inline-flex items-center gap-0.5">
                      <Star className="w-3.5 h-3.5 fill-amber-400" /> {selectedItem.rating}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-base sm:text-lg truncate mt-0.5">
                    {selectedItem.title}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedItem.isUserPublished && (
                    <button
                      type="button"
                      onClick={() => handleDeletePublishedItem(selectedItem)}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-500/15 border border-red-500/30 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Supprimer</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedItem(null);
                      setIsFullscreenPreview(false);
                    }}
                    className="fm-btn-ghost p-1.5 rounded-xl shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
                {/* Preview Controls & Multi-Page Bar */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setPreviewPageId('')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                        previewPageId === '' ? 'fm-btn-primary' : 'fm-btn-ghost'
                      }`}
                    >
                      <Layers className="w-3 h-3" /> Toutes les pages ({livePreviewPayload?.pages.length || 1})
                    </button>
                    {(livePreviewPayload?.pages || []).map((pg) => (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => setPreviewPageId(pg.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          previewPageId === pg.id ? 'fm-btn-primary' : 'fm-btn-ghost'
                        }`}
                      >
                        {pg.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('desktop')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                        previewDevice === 'desktop' ? 'fm-btn-primary' : 'fm-btn-ghost'
                      }`}
                    >
                      <Monitor className="w-3.5 h-3.5" /> Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('mobile')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                        previewDevice === 'mobile' ? 'fm-btn-primary' : 'fm-btn-ghost'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" /> Mobile
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFullscreenPreview((v) => !v)}
                      title={isFullscreenPreview ? 'Réduire' : 'Plein écran'}
                      className="fm-btn-ghost p-1.5 rounded-lg"
                    >
                      {isFullscreenPreview ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!livePreviewHtml) return;
                        const blob = new Blob([livePreviewHtml], { type: 'text/html;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        window.open(url, '_blank', 'noopener,noreferrer');
                      }}
                      title="Ouvrir le site complet dans un nouvel onglet"
                      className="fm-btn-ghost px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Nouvel onglet
                    </button>
                  </div>
                </div>

                {/* Live Interactive Site Stage */}
                <div
                  className="fm-surface-2 border rounded-2xl p-2 sm:p-3 flex justify-center overflow-hidden"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div
                    className={`transition-all duration-200 rounded-xl border overflow-hidden shadow-2xl ${
                      previewDevice === 'mobile' ? 'w-[375px] max-w-full' : 'w-full'
                    }`}
                    style={{
                      background: selectedItem.bgColor,
                      borderColor: selectedItem.primaryColor
                    }}
                  >
                    <iframe
                      key={`${selectedItem.id}_${previewPageId}_${previewDevice}`}
                      title={`Aperçu réel — ${selectedItem.title}`}
                      srcDoc={livePreviewHtml}
                      sandbox="allow-scripts allow-forms allow-popups"
                      className={`w-full border-0 bg-white ${
                        isFullscreenPreview ? 'h-[66vh]' : 'h-[480px] sm:h-[540px]'
                      }`}
                    />
                  </div>
                </div>

                {/* Description + Specs */}
                <p className="text-xs sm:text-sm fm-muted leading-relaxed">{selectedItem.desc}</p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="fm-surface-2 border rounded-xl p-3">
                    <div className="text-[10px] fm-muted uppercase font-bold">Pages / Routes</div>
                    <div className="text-sm font-extrabold mt-0.5">{selectedItem.specs.pages} pages</div>
                  </div>
                  <div className="fm-surface-2 border rounded-xl p-3">
                    <div className="text-[10px] fm-muted uppercase font-bold">Grilles Flex</div>
                    <div className="text-sm font-extrabold mt-0.5">{selectedItem.specs.cols}</div>
                  </div>
                  <div className="fm-surface-2 border rounded-xl p-3">
                    <div className="text-[10px] fm-muted uppercase font-bold">Design Tokens</div>
                    <div className="text-sm font-extrabold mt-0.5">{selectedItem.specs.tokens}</div>
                  </div>
                  <div className="fm-surface-2 border rounded-xl p-3">
                    <div className="text-[10px] fm-muted uppercase font-bold">Responsive</div>
                    <div className="text-sm font-extrabold mt-0.5">{selectedItem.specs.responsive}</div>
                  </div>
                </div>

                {/* JSON Builder Snippet */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider fm-muted">
                      Spécification JSON Builder (AppState &amp; Routes)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyJson(selectedItem)}
                      className="fm-btn-ghost px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                    >
                      {copiedId === selectedItem.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Copié
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copier JSON Builder
                        </>
                      )}
                    </button>
                  </div>
                  <pre
                    className="fm-surface-2 border rounded-xl p-3 text-[11px] overflow-x-auto leading-relaxed"
                    style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                  >
                    {JSON.stringify(
                      {
                        routes: selectedItem.routes,
                        appState: selectedItem.appState,
                        tokens: {
                          primaryColor: selectedItem.primaryColor,
                          accentColor: selectedItem.accentColor,
                          bgColor: selectedItem.bgColor
                        }
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              </div>

              <div
                className="px-4 sm:px-6 py-3.5 border-t flex flex-wrap items-center justify-between gap-2"
                style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}
              >
                <div className="text-sm font-extrabold">
                  Licence :{' '}
                  <span style={{ color: selectedItem.price === 0 ? 'var(--success)' : 'var(--accent-2)' }}>
                    {formatPriceLabel(selectedItem)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedItem(null)}
                    className="fm-btn-ghost px-3.5 py-2 rounded-xl text-xs font-semibold"
                  >
                    Fermer
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCloneItem(selectedItem)}
                    className="fm-btn-primary px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {selectedItem.price > 0 && !purchasedIds.includes(selectedItem.id) ? (
                      <>
                        <CreditCard className="w-4 h-4" />
                        <span>Acheter &amp; Activer ({formatPriceLabel(selectedItem)})</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>Cloner dans mon Builder</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* INSTALLED LIBRARY DRAWER */}
        {isLibraryOpen && (
          <div
            className="absolute inset-0 z-30 flex justify-end bg-black/60 backdrop-blur-sm"
            onClick={() => setIsLibraryOpen(false)}
          >
            <div
              className="fm-surface border-l w-full max-w-md h-full flex flex-col shadow-2xl"
              style={{ borderColor: 'var(--border)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="px-5 py-4 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--border)' }}
              >
                <div>
                  <h3 className="font-extrabold text-base">Ma Bibliothèque ({installedItems.length})</h3>
                  <p className="text-xs fm-muted">Templates clonés et prêts à injecter</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLibraryOpen(false)}
                  className="fm-btn-ghost p-1.5 rounded-xl"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {installedItems.length === 0 ? (
                  <div className="fm-surface-2 border rounded-2xl p-6 text-center space-y-2">
                    <p className="font-bold text-sm">Aucun template installé</p>
                    <p className="text-xs fm-muted">
                      Cliquez sur &laquo; Cloner &raquo; sur n&apos;importe quelle carte pour l&apos;ajouter ici et l&apos;ouvrir dans votre Builder.
                    </p>
                  </div>
                ) : (
                  installedItems.map((item) => (
                    <div
                      key={item.id}
                      className="fm-surface-2 border rounded-xl p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase fm-muted">
                          {item.catLabel}
                        </span>
                        <h4 className="font-bold text-xs truncate">{item.title}</h4>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setIsLibraryOpen(false);
                            handleCloneItem(item);
                          }}
                          className="fm-btn-primary px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                          title="Ouvrir dans le Builder"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Ouvrir
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setInstalledIds((prev) => prev.filter((id) => id !== item.id))
                          }
                          className="fm-btn-ghost p-1.5 rounded-lg text-rose-400"
                          title="Retirer de la bibliothèque"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* CREATOR PUBLISH MODAL */}
        {isPublishOpen && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-black/70 backdrop-blur-sm"
            onClick={() => setIsPublishOpen(false)}
          >
            <form
              onSubmit={handlePublishSubmit}
              className="fm-surface border w-full max-w-lg rounded-2xl overflow-hidden flex flex-col shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="px-5 py-4 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--border)' }}
              >
                <div>
                  <h3 className="font-extrabold text-base">Publier sur FlexMarket Pro</h3>
                  <p className="text-xs fm-muted">
                    Partagez ou vendez votre projet actuel à la communauté
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPublishOpen(false)}
                  className="fm-btn-ghost p-1.5 rounded-xl"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-3.5 max-h-[70vh] overflow-y-auto">
                {publishSecurityFindings.length > 0 && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 space-y-1.5">
                    <div className="text-xs font-extrabold">
                      🛡️ Publication bloquée par le scanner de sécurité ({publishSecurityFindings.length})
                    </div>
                    <ul className="space-y-1 text-[11px] max-h-32 overflow-y-auto">
                      {publishSecurityFindings.map((f, i) => (
                        <li key={f.id || i}>
                          <span className="font-bold uppercase">[{f.severity}]</span> {f.title} ({f.location}) — {f.detail}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold mb-1">Titre du template *</label>
                  <input
                    type="text"
                    required
                    value={pubTitle}
                    onChange={(e) => setPubTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                    style={{
                      background: 'var(--surface-2)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)'
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Catégorie</label>
                    <select
                      value={pubCat}
                      onChange={(e) => setPubCat(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                      style={{
                        background: 'var(--surface-2)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)'
                      }}
                    >
                      <option value="app">Application SaaS</option>
                      <option value="funnel">Funnel</option>
                      <option value="site">Site Web</option>
                      <option value="theme">Thème &amp; Bento</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Prix (€ — 0 = Gratuit)</label>
                    <input
                      type="number"
                      min={0}
                      value={pubPrice}
                      onChange={(e) => setPubPrice(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                      style={{
                        background: 'var(--surface-2)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={pubDesc}
                    onChange={(e) => setPubDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border text-xs outline-none resize-none"
                    style={{
                      background: 'var(--surface-2)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)'
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Tags (séparés par des virgules)</label>
                  <input
                    type="text"
                    value={pubTags}
                    onChange={(e) => setPubTags(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                    style={{
                      background: 'var(--surface-2)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)'
                    }}
                  />
                </div>
              </div>

              <div
                className="px-5 py-3.5 border-t flex items-center justify-end gap-2"
                style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}
              >
                <button
                  type="button"
                  onClick={() => setIsPublishOpen(false)}
                  className="fm-btn-ghost px-3.5 py-2 rounded-xl text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="fm-btn-primary px-4 py-2 rounded-xl text-xs font-bold"
                >
                  Publier maintenant
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* ULTIMATE CHECKOUT POUR ACHATS & ACTIVATIONS */}
      {checkoutTarget && (
        <UltimateCheckout
          isModal={true}
          isOpen={true}
          onClose={() => setCheckoutTarget(null)}
          onCancel={() => setCheckoutTarget(null)}
          amount={
            checkoutTarget.kind === 'theme'
              ? Math.max(500, getItemAmountFcfa(checkoutTarget.item))
              : checkoutTarget.ext.priceFcfa || 5000
          }
          currency="FCFA"
          orderDescription={
            checkoutTarget.kind === 'theme'
              ? `Achat & Activation Template FlexMarket : ${checkoutTarget.item.title}`
              : `Déblocage & Activation Extension : ${checkoutTarget.ext.name}`
          }
          product={
            checkoutTarget.kind === 'theme'
              ? {
                  id: checkoutTarget.item.id,
                  name: checkoutTarget.item.title,
                  price: Math.max(500, getItemAmountFcfa(checkoutTarget.item))
                }
              : {
                  id: `addon_${checkoutTarget.ext.id}`,
                  name: `Extension ${checkoutTarget.ext.name}`,
                  price: checkoutTarget.ext.priceFcfa || 5000
                }
          }
          storeName="FlexMarket Pro • NaNaSwitch"
          onSuccess={(details: any) => {
            if (checkoutTarget.kind === 'theme') {
              const purchasedItem = checkoutTarget.item;
              const amountFcfa = Math.max(500, getItemAmountFcfa(purchasedItem));
              setCheckoutTarget(null);
              fetch('/api/marketplace/purchase', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  templateId: purchasedItem.id,
                  templateTitle: purchasedItem.title,
                  buyerId: effectiveUserId || null,
                  buyerEmail: effectiveUserEmail || details?.customerEmail || null,
                  authorId: purchasedItem.authorId || null,
                  authorName: purchasedItem.author,
                  amountFcfa,
                  paymentProvider: details?.provider || details?.paymentMethod || 'UltimateCheckout',
                  paymentReference: details?.reference || details?.orderId || null
                })
              })
                .then((r) => r.json())
                .then((res) => {
                  if (res?.purchase) {
                    setEarningsRows((prev) => [res.purchase, ...prev]);
                  }
                })
                .catch(() => {});
              finalizeCloneItem(purchasedItem);
            } else {
              const ext = checkoutTarget.ext;
              const amountFcfa = ext.priceFcfa || 5000;
              setCheckoutTarget(null);
              fetch('/api/marketplace/purchase', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  templateId: `addon_${ext.id}`,
                  templateTitle: `Extension ${ext.name}`,
                  buyerId: effectiveUserId || null,
                  buyerEmail: effectiveUserEmail || details?.customerEmail || null,
                  authorId: null,
                  authorName: 'NaNaSwitch Official',
                  amountFcfa,
                  paymentProvider: details?.provider || details?.paymentMethod || 'UltimateCheckout',
                  paymentReference: details?.reference || details?.orderId || null
                })
              }).catch(() => {});
              if (onToggleExtension) {
                onToggleExtension(ext, true);
              }
              if (onUpdateExtensionSetting) {
                onUpdateExtensionSetting(ext.id, 'unlocked', true);
                if (ext.defaultSettings) {
                  Object.entries(ext.defaultSettings).forEach(([k, v]) =>
                    onUpdateExtensionSetting(ext.id, k, v)
                  );
                }
              }
              notify(`🧩 Extension "${ext.name}" achetée et activée avec succès !`);
            }
          }}
        />
      )}
    </div>
  );
};

export default ThemeMarketplaceModal;

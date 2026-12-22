import { PLATFORM_COMMISSION_RATE } from '../config/commissionRates';
import { ExportableBlock, ExportablePage } from '../components/storeBuilder/funnelThemeExporter';
import { PRESET_THEME_KITS } from '../components/storeBuilder/funnelThemeKits';

export interface MarketplaceThemeItem {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number; // 0 = Gratuit, sinon FCFA
  commissionRate: number; // 0.14 (14% plateforme, 86% créateur) — voir config/commissionRates.ts
  authorName: string;
  badge: string;
  previewGradient: string;
  status: 'approved' | 'pending';
  salesCount: number;
  rating: number;
  createdAt: string;
  themeMeta: {
    title: string;
    subtitle: string;
    primaryColor: string;
    accentColor: string;
    bgColor: string;
    surfaceColor?: string;
    textColor?: string;
    mutedColor?: string;
    designPreset?: string;
    heroImage?: string;
  };
  pages: ExportablePage[];
  stepsData: Record<string, ExportableBlock[]>;
}

const MARKETPLACE_STORAGE_KEY = 'nana_theme_marketplace_v1';
const PURCHASED_THEMES_KEY = 'nana_purchased_theme_ids_v1';

const SEEDED_MARKETPLACE_THEMES: MarketplaceThemeItem[] = PRESET_THEME_KITS.map((kit, idx) => ({
  id: kit.id,
  name: kit.name,
  category: kit.category,
  description: kit.description,
  price: idx === 0 ? 0 : idx % 2 === 0 ? 15000 : 0,
  commissionRate: PLATFORM_COMMISSION_RATE,
  authorName: 'NaNaSwitch Official',
  badge: kit.badge,
  previewGradient: kit.previewGradient,
  status: 'approved',
  salesCount: 18 + idx * 11,
  rating: 4.9,
  createdAt: '2026-11-01T10:00:00.000Z',
  themeMeta: kit.themeMeta,
  pages: kit.pages,
  stepsData: kit.stepsData
}));

function readStoredThemes(): MarketplaceThemeItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(MARKETPLACE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredThemes(items: MarketplaceThemeItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MARKETPLACE_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export function getPurchasedThemeIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PURCHASED_THEMES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function listMarketplaceThemes(): MarketplaceThemeItem[] {
  const custom = readStoredThemes();
  const byId = new Map<string, MarketplaceThemeItem>();
  SEEDED_MARKETPLACE_THEMES.forEach((t) => byId.set(t.id, t));
  custom.forEach((t) => byId.set(t.id, t));
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function submitMarketplaceTheme(input: {
  name: string;
  category: string;
  description: string;
  price: number;
  authorName: string;
  themeMeta: MarketplaceThemeItem['themeMeta'];
  pages: ExportablePage[];
  stepsData: Record<string, ExportableBlock[]>;
}): MarketplaceThemeItem {
  const gradients = [
    'from-indigo-600 via-purple-600 to-pink-500',
    'from-emerald-500 via-teal-500 to-sky-500',
    'from-amber-500 via-orange-500 to-rose-500',
    'from-sky-500 via-blue-600 to-indigo-600'
  ];
  const cleanId =
    input.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') +
    '-' +
    Date.now().toString().slice(-4);

  const sanitizedStepsData: Record<string, ExportableBlock[]> = {};
  Object.entries(input.stepsData || {}).forEach(([pageId, blocks]) => {
    sanitizedStepsData[pageId] = Array.isArray(blocks)
      ? blocks.map((blk) => {
          const cleanData: Record<string, any> = { ...((blk as any)?.data || {}) };
          delete cleanData.productId;
          delete cleanData.productIds;
          delete cleanData.selectedProductIds;
          delete cleanData.assignedProductIds;
          delete cleanData.products;
          delete cleanData.catalogProducts;
          delete cleanData.featuredProducts;
          delete cleanData.storeName;
          delete cleanData.storeSlug;
          delete cleanData.whatsappNumber;
          delete cleanData.whatsappPhone;
          return {
            ...JSON.parse(JSON.stringify(blk)),
            data: cleanData
          };
        })
      : [];
  });

  const newTheme: MarketplaceThemeItem = {
    id: cleanId,
    name: input.name.trim(),
    category: input.category,
    description: input.description.trim() || `Thème multi-pages complet (${input.pages.length} pages).`,
    price: Math.max(0, Number(input.price) || 0),
    commissionRate: PLATFORM_COMMISSION_RATE,
    authorName: input.authorName.trim() || 'Créateur NaNaSwitch',
    badge: `${input.pages.length} PAGES • CRÉATEUR`,
    previewGradient: gradients[Math.floor(Math.random() * gradients.length)],
    status: 'approved',
    salesCount: 0,
    rating: 5.0,
    createdAt: new Date().toISOString(),
    themeMeta: input.themeMeta,
    pages: input.pages,
    stepsData: sanitizedStepsData
  };

  const existing = readStoredThemes();
  writeStoredThemes([newTheme, ...existing]);
  return newTheme;
}

export function purchaseOrActivateMarketplaceTheme(themeId: string): {
  theme: MarketplaceThemeItem | null;
  platformFee: number;
  creatorNet: number;
} {
  const all = listMarketplaceThemes();
  const target = all.find((t) => t.id === themeId) || null;
  if (!target) {
    return { theme: null, platformFee: 0, creatorNet: 0 };
  }

  const price = Math.max(0, target.price || 0);
  const platformFee = Math.round(price * (target.commissionRate || PLATFORM_COMMISSION_RATE));
  const creatorNet = price - platformFee;

  const updatedStored = readStoredThemes();
  const idx = updatedStored.findIndex((t) => t.id === themeId);
  if (idx >= 0) {
    updatedStored[idx] = {
      ...updatedStored[idx],
      salesCount: (updatedStored[idx].salesCount || 0) + 1
    };
    writeStoredThemes(updatedStored);
  } else {
    // Cloner le thème officiel avec salesCount incrémenté pour suivi
    writeStoredThemes([
      { ...target, salesCount: (target.salesCount || 0) + 1 },
      ...updatedStored
    ]);
  }

  if (typeof window !== 'undefined') {
    const purchased = Array.from(new Set([...getPurchasedThemeIds(), themeId]));
    try {
      localStorage.setItem(PURCHASED_THEMES_KEY, JSON.stringify(purchased));
    } catch {}
  }

  return { theme: target, platformFee, creatorNet };
}

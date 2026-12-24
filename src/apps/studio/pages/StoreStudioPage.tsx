import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { VendorCommandBar } from '../../../components/storeBuilder/VendorCommandBar';
import { ThemeCustomizerSidebar } from '../../../components/storeBuilder/ThemeCustomizerSidebar';
import { CustomThemeArchitectSidebar } from '../../../components/storeBuilder/CustomThemeArchitectSidebar';
import { SlidersHorizontal } from 'lucide-react';
import { ConstructorErrorBoundary } from '../../../components/storeBuilder/ConstructorErrorBoundary';
import { ThemePresetsAndDraftManager } from '../../../components/storeBuilder/ThemePresetsAndDraftManager';
import { ThemeWrapper } from '../../../themes/ThemeWrapper';
import { THEME_MOOD_PRESETS } from '../../../themes/blankCustom/moodStyles';
import { triggerOpenFunnel } from '../../../themes/themeUtils';
import { ThemeSelectorModal } from '../../../components/theme/ThemeSelectorModal';
import { ThemeMarketplaceModal } from '../../../components/storeBuilder/ThemeMarketplaceModal';
import { AddProductModal } from '../../../components/storeBuilder/AddProductModal';
import { QuickCatalogDrawer } from '../../../components/storeBuilder/QuickCatalogDrawer';
import { ThemeSiteSettingsModal } from '../components/storeBuilder/ThemeSiteSettingsModal';
import { StudioSubscriptionModal } from '../components/storeBuilder/StudioSubscriptionModal';
import { UniverseKycModal } from '../../../components/kyc/UniverseKycModal';
import { createDefaultUniverseKycForm, createUniverseFromKycForm } from '../../../services/universeKycService';
import { StoreLegalAndTrackingModals } from '../../../components/storeBuilder/StoreLegalAndTrackingModals';
import { StoreConfig, StoreProductItem } from '../../../components/storeBuilder/types';
import { FALLBACK_STUDIO_PRODUCTS, getDefaultCustomConfig } from '../../../components/storeBuilder/themeStudioConstants';
import { InventoryProduct, StoreUser, StoreSubscription, ThemeCustomizationConfig } from '../../../types';
import { supabase } from '@/lib/supabase';
import { playTapBeep, playValidationBeep } from '../../../utils/audio';
import { ensureMandatoryStoreSlug, ensureMandatoryProductSlug, getSafeStoreSlug } from '../../../utils/slugEngine';
import { getThemeRoutePrefix } from '../../../utils/themeRoutePrefix';
import { ensureAndPersistTenantSlug } from '../../../utils/slugService';
import { buildPublicShopUrl } from '../../../config/domains';
import { isSuperAdminLocally } from '../../../services/superAdminService';

interface StoreStudioPageProps {
  storeId?: string;
  currentUser?: StoreUser | null;
  subscription?: StoreSubscription | null;
  inventory?: InventoryProduct[];
  onBackToDashboard?: () => void;
  onNavigate?: (path: string) => void;
  initialOpenThemes?: boolean;
  onAddInventoryProduct?: (product: InventoryProduct) => void;
}

export const StoreStudioPage: React.FC<StoreStudioPageProps> = ({
  storeId: propStoreId,
  currentUser,
  subscription,
  inventory = [],
  onBackToDashboard,
  onNavigate,
  initialOpenThemes,
  onAddInventoryProduct
}) => {
  // 1. Détermination de l'ID effectif de boutique (priorité à propStoreId explicite pour isoler chaque boutique/commerçant)
  const targetStoreId = useMemo(() => {
    if (propStoreId && propStoreId.trim() && propStoreId !== 'default') return propStoreId.trim();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const qStore = params.get('store') || params.get('storeId') || params.get('shop');
      if (qStore && qStore.trim()) return qStore.trim();
    }
    if (currentUser?.storeId) return currentUser.storeId;
    if (currentUser?.uid) return currentUser.uid;
    return 'store-konkobo-telecom';
  }, [propStoreId, currentUser?.storeId, currentUser?.uid]);

  // Produits personnalisés locaux du Studio (chargés depuis le cache du tenant)
  const [studioCustomProducts, setStudioCustomProducts] = useState<InventoryProduct[]>(() => {
    try {
      const customKey = `nana_tenant_${targetStoreId}_custom_store_products`;
      const invKey = `nana_tenant_${targetStoreId}_inventory`;
      const rawCustom = typeof window !== 'undefined' ? localStorage.getItem(customKey) : null;
      const rawInv = typeof window !== 'undefined' ? localStorage.getItem(invKey) : null;
      const parsedCustom: InventoryProduct[] = rawCustom ? JSON.parse(rawCustom) : [];
      const parsedInv: InventoryProduct[] = rawInv ? JSON.parse(rawInv) : [];
      const mergedMap = new Map<string, InventoryProduct>();
      [...parsedCustom, ...parsedInv].forEach(p => {
        if (p && p.id && !mergedMap.has(p.id)) mergedMap.set(p.id, p);
      });
      return Array.from(mergedMap.values());
    } catch {
      return [];
    }
  });

  // 2. Feedback utilisateur & Toasts (Déclaré en premier pour garantir l'absence de TDZ)
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  // 3. Mode Viewport & États d'interface
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [mobileActiveSlide, setMobileActiveSlide] = useState<'editor' | 'preview'>('preview');
  const [isCustomizerOpen, setIsCustomizerOpen] = useState<boolean>(true);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);

  // Gestion du geste tactile (Swipe gauche/droite) pour faire défiler Modules <-> Vitrine sur Mobile
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;
    
    // Seulement si le mouvement horizontal est prédominant et suffisant (> 50px)
    if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
      if (deltaX < 0) {
        // Swipe vers la gauche -> Aller vers Vitrine en Direct
        setMobileActiveSlide('preview');
        playTapBeep();
      } else {
        // Swipe vers la droite -> Aller vers Modules & Personnalisation
        setMobileActiveSlide('editor');
        setIsCustomizerOpen(true);
        playTapBeep();
      }
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  }, []);

  // 4. Modales d'administration & Tiroirs d'action
  const optimisticThemeRef = useRef<{ themeId: string; timestamp: number } | null>(null);
  const [showThemeSelectorModal, setShowThemeSelectorModal] = useState<boolean>(() => {
    if (initialOpenThemes !== undefined) return initialOpenThemes;
    return true;
  });
  const [showMarketplaceModal, setShowMarketplaceModal] = useState<boolean>(false);
  const [showAddProductModal, setShowAddProductModal] = useState<boolean>(() => {
    try {
      const key = `nana_add_product_modal_open_${storeId || 'default'}`;
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  });
  const [isQuickCatalogOpen, setIsQuickCatalogOpen] = useState<boolean>(false);
  const [showPresetsModal, setShowPresetsModal] = useState<boolean>(false);
  const [showSiteSettingsModal, setShowSiteSettingsModal] = useState<boolean>(false);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState<boolean>(false);
  const [showUniverseKycModal, setShowUniverseKycModal] = useState<boolean>(false);
  const [universeKycSubmitting, setUniverseKycSubmitting] = useState<boolean>(false);
  const [linkedUniverseId, setLinkedUniverseId] = useState<string>(() => {
    try {
      return localStorage.getItem(`nana_studio_universe_id_${targetStoreId}`) || '';
    } catch {
      return '';
    }
  });
  const [universeKycStatus, setUniverseKycStatus] = useState<string>(() => {
    try {
      return localStorage.getItem(`nana_studio_universe_status_${targetStoreId}`) || 'none';
    } catch {
      return 'none';
    }
  });
  const [universeKycForm, setUniverseKycForm] = useState<Record<string, any>>(() =>
    createDefaultUniverseKycForm({
      appName: currentUser?.storeName || '',
      fullName: currentUser?.name || '',
      phone: currentUser?.phone || '',
      companyEmail: currentUser?.email || '',
    })
  );
  const [studioSubStatus, setStudioSubStatus] = useState<'trial' | 'active' | 'expired'>(() => {
    const raw = String((subscription as any)?.status || '').toUpperCase();
    if (raw === 'ACTIVE') return 'active';
    if (raw === 'EXPIRED' || raw === 'CANCELLED') return 'expired';
    return 'trial';
  });
  const [studioTrialDaysLeft, setStudioTrialDaysLeft] = useState<number>(() => {
    const endRaw = (subscription as any)?.expiresAt || (subscription as any)?.trialEndsAt;
    if (endRaw) {
      const diff = Math.ceil((new Date(endRaw).getTime() - Date.now()) / 86_400_000);
      if (Number.isFinite(diff)) return Math.max(0, diff);
    }
    return 30;
  });

  // Synchronisation du statut d'abonnement depuis la session Studio serveur (ex: retour webhook)
  useEffect(() => {
    let cancelled = false;
    fetch('/api/tenant/studio-session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const sub = data?.session?.subscription;
        if (!cancelled && sub && (sub.status === 'trial' || sub.status === 'active' || sub.status === 'expired')) {
          setStudioSubStatus(sub.status);
          if (typeof sub.trialDaysLeft === 'number') setStudioTrialDaysLeft(sub.trialDaysLeft);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showSubscriptionModal]);

  const studioAppAdapter = useMemo(
    () => ({
      id: linkedUniverseId || propStoreId || '',
      name: (currentUser as any)?.storeName || (currentUser as any)?.name || propStoreId || 'Boutique',
      subscription: subscription || { status: studioSubStatus.toUpperCase() },
      kyc: { companyEmail: (currentUser as any)?.email || '' },
      balances: { XOF: 0 },
    }),
    [linkedUniverseId, propStoreId, currentUser, subscription, studioSubStatus]
  );
  const [blueprintSafetyToast, setBlueprintSafetyToast] = useState<{ message: string; previousConfig: ThemeCustomizationConfig } | null>(null);
  const [productToEdit, setProductToEdit] = useState<any | null>(null);
  const [addProductInitialCard, setAddProductInitialCard] = useState<number | undefined>(undefined);
  const [activeCustomizerAccordion, setActiveCustomizerAccordion] = useState<number | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Tous les produits');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<StoreProductItem | null>(null);

  const isSuperAdmin = isSuperAdminLocally(currentUser);

  // 6. Configuration de la boutique chargée strictement pour targetStoreId (zéro fuite globale entre boutiques)
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => {
    const localActiveTheme = (typeof window !== 'undefined' ? (
      localStorage.getItem(`nana_active_theme_id_${targetStoreId}`) ||
      localStorage.getItem(`nana_boutique_theme_id_${targetStoreId}`)
    ) : null);

    try {
      const cached = localStorage.getItem(`nana_tenant_${targetStoreId}_store_config`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (localActiveTheme) {
          parsed.active_theme_id = localActiveTheme;
          parsed.activeThemeId = localActiveTheme;
        }
        return parsed;
      }
    } catch {}
    return {
      storeName: currentUser?.storeName || 'Ma Boutique Studio',
      whatsappPhone: currentUser?.phone || '',
      welcomeText: 'Bienvenue sur notre boutique officielle',
      logoUrl: '',
      bannerImage: '',
      currency: 'CFA',
      slug: targetStoreId.replace(/^store-/, ''),
      active_theme_id: localActiveTheme || 'theme-minimal-royal',
      activeThemeId: localActiveTheme || 'theme-minimal-royal',
      theme: 'light'
    };
  });

  // 7. Thème actif & Slug effectif
  const activeThemeId = useMemo(() => {
    return storeConfig.active_theme_id || storeConfig.activeThemeId || 'theme-minimal-royal';
  }, [storeConfig.active_theme_id, storeConfig.activeThemeId]);

  const storeSlug = getSafeStoreSlug(storeConfig, currentUser as any) || storeConfig?.slug || currentUser?.storeId || currentUser?.uid || 'ma-boutique';

  const effectiveStoreSlug = useMemo(() => {
    return (storeSlug || (storeConfig.slug || targetStoreId || 'ma-boutique')).replace(/^store-/, '');
  }, [storeSlug, storeConfig.slug, targetStoreId]);

  // 8. Personnalisation Thème : Saved & Draft
  const [savedThemeConfig, setSavedThemeConfig] = useState<ThemeCustomizationConfig>(() => {
    try {
      const cached = localStorage.getItem(`nana_studio_${targetStoreId}_theme_customization`);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {}
    return getDefaultCustomConfig(
      currentUser?.storeName,
      currentUser?.phone,
      storeConfig.active_theme_id || storeConfig.activeThemeId
    );
  });

  // Clé d'auto-sauvegarde strictement isolée par boutique (targetStoreId)
  const autoDraftKey = `nanasore_auto_draft_${targetStoreId}`;

  // Récupération Anti-Coupure au démarrage (strictement scopée à targetStoreId)
  const [draftThemeConfig, setDraftThemeConfig] = useState<ThemeCustomizationConfig>(() => {
    try {
      const localDraftRaw = localStorage.getItem(autoDraftKey) || localStorage.getItem('nanasore_studio_draft_' + targetStoreId);
      if (localDraftRaw) {
        const parsed = JSON.parse(localDraftRaw);
        if (parsed?.config && typeof parsed.config === 'object') {
          return parsed.config;
        }
        if (parsed?.customSections || parsed?.customMood) {
          return parsed;
        }
      }
    } catch {}
    return savedThemeConfig;
  });

  // Indicateur d'Auto-Save en continu
  // Synchronisation avec les univers réellement possédés par le compte (débloque l'abonnement même sans passer par le dashboard)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/universes');
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        const list: any[] = Array.isArray(json?.universes) ? json.universes : [];
        if (cancelled || list.length === 0) return;

        const pickId = (u: any) => String(u?.id || u?.storeId || '');
        let chosen: any = linkedUniverseId
          ? list.find((u) => pickId(u) === linkedUniverseId)
          : null;
        if (!chosen) chosen = list.find((u) => pickId(u) === targetStoreId);
        if (!chosen) {
          let activeId = '';
          try {
            activeId = localStorage.getItem('nana_current_app_id') || '';
          } catch {}
          if (activeId) chosen = list.find((u) => pickId(u) === activeId);
        }
        if (!chosen && list.length >= 1) chosen = list[0];
        if (!chosen) return;

        const chosenId = pickId(chosen);
        const chosenStatus = String(chosen.status || 'PENDING_KYC');
        if (!cancelled) {
          setLinkedUniverseId(chosenId);
          setUniverseKycStatus(chosenStatus);
          try {
            localStorage.setItem(`nana_studio_universe_id_${targetStoreId}`, chosenId);
            localStorage.setItem(`nana_studio_universe_status_${targetStoreId}`, chosenStatus);
          } catch {}
        }
      } catch {
        // Hors ligne : le mapping local reste utilisé
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [targetStoreId, linkedUniverseId]);

  const handleUniverseKycSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (universeKycSubmitting) return;
      setUniverseKycSubmitting(true);
      try {
        const result = await createUniverseFromKycForm({
          form: universeKycForm,
          currentUser,
          studioStoreId: targetStoreId,
          themeConfig: draftThemeConfig,
          activeThemeId,
          storeSlug: effectiveStoreSlug,
        });
        setLinkedUniverseId(result.universeId);
        setUniverseKycStatus(result.status);
        try {
          localStorage.setItem(`nana_studio_universe_id_${targetStoreId}`, result.universeId);
          localStorage.setItem(`nana_studio_universe_status_${targetStoreId}`, result.status);
        } catch {}
        setShowUniverseKycModal(false);
        showToast(
          `Univers « ${result.universeName} » créé ! Dossier en attente de validation Super Admin — le Studio et l'abonnement sont déjà utilisables.`
        );
      } catch (err: any) {
        showToast(`❌ ${err?.message || 'Erreur lors de la création de votre univers.'}`);
      } finally {
        setUniverseKycSubmitting(false);
      }
    },
    [
      universeKycSubmitting,
      universeKycForm,
      currentUser,
      targetStoreId,
      draftThemeConfig,
      activeThemeId,
      effectiveStoreSlug,
      showToast,
    ]
  );

  const [lastAutoSaveTime, setLastAutoSaveTime] = useState<string>(() => {
    const now = new Date();
    return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  });
  const [isAutoSaving, setIsAutoSaving] = useState<boolean>(false);

  // Pile d'Historique pour Undo / Redo (Jusqu'à 20 états)
  const [historyStack, setHistoryStack] = useState<ThemeCustomizationConfig[]>([]);
  const [redoStack, setRedoStack] = useState<ThemeCustomizationConfig[]>([]);
  const isUndoRedoActive = useRef<boolean>(false);

  // Détection des modifications non publiées
  const hasUnsavedChanges = useMemo(() => {
    return JSON.stringify(draftThemeConfig) !== JSON.stringify(savedThemeConfig);
  }, [draftThemeConfig, savedThemeConfig]);

  // Vérifie si la boutique ouverte dans le Studio appartient au compte connecté OU est une boutique gérée par l'agence / super-admin
  const isOwnAccountStore = useMemo(() => {
    const lowerTarget = String(targetStoreId || '').toLowerCase();
    if (isSuperAdmin) return true;
    if (lowerTarget === 'sandbox' || lowerTarget === 'sandbox-admin' || lowerTarget === 'demo-admin') {
      return true;
    }
    if (!currentUser?.uid && !currentUser?.storeId) return true;
    return targetStoreId === currentUser.uid || targetStoreId === currentUser.storeId;
  }, [targetStoreId, currentUser?.uid, currentUser?.storeId, isSuperAdmin]);

  // 9. Produits & Catégories (Unification Inventaire POS + Produits ajoutés dans Studio — strictement isolés par boutique)
  const allProducts: StoreProductItem[] = useMemo(() => {
    // Fusionner l'inventaire en prop UNIQUEMENT si c'est la boutique du compte connecté
    const combinedMap = new Map<string, any>();
    
    // 1. D'abord les produits locaux du studio (scopés à targetStoreId)
    studioCustomProducts.forEach(p => {
      if (p && p.id) combinedMap.set(p.id, p);
    });

    // 2. Ensuite les produits passés par inventory prop (uniquement si même propriétaire)
    if (isOwnAccountStore) {
      (inventory || []).forEach(p => {
        if (p && p.id) combinedMap.set(p.id, p);
      });
    }

    const combinedList = Array.from(combinedMap.values());

    if (combinedList.length > 0) {
      return combinedList.map((inv: any, idx) => {
        const prodSlug = ensureMandatoryProductSlug({
          id: inv.id || `p-${idx}`,
          name: inv.name,
          slug: inv.slug || inv.productSlug
        });
        return {
          id: inv.id || `p-${idx}`,
          name: inv.name,
          slug: prodSlug,
          productSlug: prodSlug,
          price: inv.sellingPrice || inv.salePrice || inv.price || 0,
          originalPrice: inv.originalPrice || (inv.price ? inv.price * 1.2 : 0),
          category: inv.category || 'Tous les produits',
          image: inv.photoUrl || inv.imageUrl || inv.image || '',
          stock: inv.stock !== undefined ? inv.stock : (inv.currentStock || 10),
          description: inv.richDescription || inv.description || '',
          richDescription: inv.richDescription || inv.description || '',
          shortDescription: inv.shortDescription || '',
          badge: inv.badge || (idx === 0 ? 'Top Vente' : undefined),
          linkedFunnelId: inv.linkedFunnelId,
          funnelDisplayMode: inv.funnelDisplayMode,
          colorSwatches: inv.colorSwatches,
          sizeOptions: inv.sizeOptions,
          keyFeatures: inv.keyFeatures,
          routineVideoUrls: inv.routineVideoUrls,
          bundleProductIds: inv.bundleProductIds,
          bundleDiscountPercent: inv.bundleDiscountPercent,
          liveLotBadge: inv.liveLotBadge,
          mediaSlides: inv.mediaSlides,
          images: inv.images,
          gallery: inv.gallery,
          secondaryImage: inv.secondaryImage,
          catalogThumbShape: inv.catalogThumbShape
        };
      });
    }
    return FALLBACK_STUDIO_PRODUCTS.map(p => ({
      ...p,
      slug: ensureMandatoryProductSlug(p),
      productSlug: ensureMandatoryProductSlug(p)
    }));
  }, [inventory, studioCustomProducts]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Tous les produits']);
    allProducts.forEach(p => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [allProducts]);

  const filteredProducts = useMemo(() => {
    return allProducts.filter(p => {
      const matchCat = selectedCategory === 'Tous les produits' || p.category === selectedCategory;
      const matchSearch = !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [allProducts, selectedCategory, searchQuery]);

  // 10. Méthodes et Callbacks d'actions (Undo, Redo, Publish, Reset, etc.)
  const handleConfigChange = useCallback((newConfig: ThemeCustomizationConfig) => {
    if (!isUndoRedoActive.current) {
      setDraftThemeConfig(prev => {
        if (JSON.stringify(prev) !== JSON.stringify(newConfig)) {
          setHistoryStack(h => [...h.slice(-19), prev]);
          setRedoStack([]);
        }
        return newConfig;
      });
    } else {
      setDraftThemeConfig(newConfig);
    }
  }, []);

  const handleUndo = useCallback(() => {
    if (historyStack.length === 0) return;
    playTapBeep();
    const previous = historyStack[historyStack.length - 1];
    isUndoRedoActive.current = true;
    setRedoStack(r => [...r, draftThemeConfig]);
    setHistoryStack(h => h.slice(0, h.length - 1));
    setDraftThemeConfig(previous);
    setTimeout(() => {
      isUndoRedoActive.current = false;
    }, 50);
    showToast('↩️ Modification annulée');
  }, [historyStack, draftThemeConfig, showToast]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    playTapBeep();
    const next = redoStack[redoStack.length - 1];
    isUndoRedoActive.current = true;
    setHistoryStack(h => [...h, draftThemeConfig]);
    setRedoStack(r => r.slice(0, r.length - 1));
    setDraftThemeConfig(next);
    setTimeout(() => {
      isUndoRedoActive.current = false;
    }, 50);
    showToast('↪️ Modification rétablie');
  }, [redoStack, draftThemeConfig, showToast]);

  const handlePublishTheme = useCallback(async () => {
    if (!targetStoreId) return;
    setIsPublishing(true);
    try {
      const blankIndex = draftThemeConfig.blankIndex || storeConfig.blankThemeIndex || 1;
      const prefix = getThemeRoutePrefix(activeThemeId, blankIndex);
      const publicShopUrl = buildPublicShopUrl(effectiveStoreSlug, { themeId: activeThemeId, blankIndex });

      const storePayload = {
        themeCustomization: draftThemeConfig,
        activeThemeId: activeThemeId,
        active_theme_id: activeThemeId,
        activeThemePrefix: prefix,
        blankThemeIndex: blankIndex,
        publicShopUrl: publicShopUrl,
        slug: effectiveStoreSlug,
        storeSlug: effectiveStoreSlug,
        tenantSlug: effectiveStoreSlug,
        themeRoutePattern: 'https://nsore.shop/{themePrefix}/{storeSlug}',
        productRoutePattern: 'https://nsore.shop/{themePrefix}/{storeSlug}/p/{productSlug}',
        funnelRoutePattern: 'https://nsore.shop/{themePrefix}/{storeSlug}/f/{funnelSlug}',
        storeName: draftThemeConfig.storeName || draftThemeConfig.brandName || storeConfig.storeName,
        whatsappPhone: draftThemeConfig.whatsappNumber || storeConfig.whatsappPhone,
        orangeMerchantCode: draftThemeConfig.orangeMerchantCode || draftThemeConfig.siteSettings?.orangeMerchantCode || (storeConfig as any).orangeMerchantCode || '',
        wavePaymentLink: draftThemeConfig.wavePaymentLink || draftThemeConfig.siteSettings?.wavePaymentLink || (storeConfig as any).wavePaymentLink || '',
        merchantCountry: draftThemeConfig.merchantCountry || draftThemeConfig.siteSettings?.merchantCountry || (storeConfig as any).merchantCountry || 'BF',
        contactEmail: draftThemeConfig.siteSettings?.contactEmail || draftThemeConfig.footerEmail || '',
        logoUrl: draftThemeConfig.logoUrl || storeConfig.logoUrl,
        bannerImage: draftThemeConfig.heroBannerImageUrl || storeConfig.bannerImage,
        updatedAt: new Date().toISOString()
      };

      // 1. Publication prioritaire Supabase SQL (table public.app_registry & public.tenants)
      const { error: regUpsertErr } = await supabase
        .from('app_registry')
        .upsert({
          key: `theme_config_${targetStoreId}`,
          name: 'theme_config',
          tenant_id: targetStoreId,
          module_key: 'theme_config',
          theme_key: activeThemeId,
          config_json: {
            activeThemeId,
            active_theme_id: activeThemeId,
            themePrefix: prefix,
            publicShopUrl,
            storeSlug: effectiveStoreSlug,
            customConfig: draftThemeConfig,
            colors: {
              primary: draftThemeConfig.primaryAccentColor || '#2563EB',
              background: draftThemeConfig.backgroundColor || '#FBF9F5',
            },
            updated_at: new Date().toISOString()
          },
          updated_at: new Date().toISOString()
        }, { onConflict: 'key' });

      if (regUpsertErr) {
        console.error('[Studio] Échec publication Supabase app_registry:', regUpsertErr.message);
        throw new Error(`Échec de sauvegarde en base (${regUpsertErr.message})`);
      }

      const isStoreUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetStoreId);
      if (isStoreUUID) {
        await supabase
          .from('tenants')
          .upsert({
            id: targetStoreId,
            name: draftThemeConfig.storeName || storeConfig.storeName,
            slug: effectiveStoreSlug,
            logo_url: draftThemeConfig.logoUrl || storeConfig.logoUrl,
            primary_color: draftThemeConfig.primaryAccentColor || '#2563EB',
            updated_at: new Date().toISOString()
          }, { onConflict: 'id' });
      }

      // 3. Synchronisation du slug centralisé
      try {
        await ensureAndPersistTenantSlug(
          targetStoreId,
          {
            ...storePayload,
            storeName: draftThemeConfig.storeName || storeConfig.storeName
          },
          currentUser?.uid || targetStoreId,
          { themeId: activeThemeId, blankIndex }
        );
      } catch (slugErr) {
        console.warn('[Studio] Notice persistance slug :', slugErr);
      }

      setSavedThemeConfig(draftThemeConfig);
      try {
        localStorage.setItem(`nana_studio_${targetStoreId}_theme_customization`, JSON.stringify(draftThemeConfig));
        localStorage.setItem('nana_active_theme_prefix', prefix);
        localStorage.setItem('nana_public_shop_url', publicShopUrl);
      } catch {}
      showToast(`✅ Vitrine publiée sur nsore.shop/${prefix}/${effectiveStoreSlug} !`);
      playValidationBeep();
    } catch (err: any) {
      console.error('[Studio] Erreur publication vitrine:', err);
      showToast(`❌ ${err?.message || 'Erreur lors de la publication de la vitrine'}`);
    } finally {
      setIsPublishing(false);
    }
  }, [targetStoreId, draftThemeConfig, activeThemeId, effectiveStoreSlug, storeConfig, currentUser, showToast]);

  const handleResetTheme = useCallback(() => {
    playTapBeep();
    setDraftThemeConfig(savedThemeConfig);
    showToast('🔄 Personnalisation réinitialisée aux valeurs sauvegardées');
  }, [savedThemeConfig, showToast]);

  const handleDeleteProduct = useCallback(async (productId: string, productName: string) => {
    try {
      playTapBeep();
      const updated = studioCustomProducts.filter(p => p.id !== productId);
      setStudioCustomProducts(updated);

      const customKey = `nana_tenant_${targetStoreId}_custom_store_products`;
      localStorage.setItem(customKey, JSON.stringify(updated));

      const invKey = `nana_tenant_${targetStoreId}_inventory`;
      const existingInvRaw = localStorage.getItem(invKey);
      if (existingInvRaw) {
        try {
          const inv: any[] = JSON.parse(existingInvRaw);
          localStorage.setItem(invKey, JSON.stringify(inv.filter(p => p.id !== productId)));
        } catch {}
      }

      await supabase
        .from('app_registry')
        .upsert({
          key: `products_${targetStoreId}`,
          name: 'store_products',
          tenant_id: targetStoreId,
          module_key: 'products',
          config_json: {
            products: updated,
            updated_at: new Date().toISOString()
          },
          updated_at: new Date().toISOString()
        }, { onConflict: 'key' });

      const cleanSlug = effectiveStoreSlug;
      if (cleanSlug && cleanSlug !== targetStoreId) {
        await supabase
          .from('app_registry')
          .upsert({
            key: `products_${cleanSlug}`,
            name: 'store_products',
            tenant_id: cleanSlug,
            module_key: 'products',
            config_json: {
              products: updated,
              updated_at: new Date().toISOString()
            },
            updated_at: new Date().toISOString()
          }, { onConflict: 'key' });
      }

      const isStoreUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId);
      if (isStoreUUID) {
        await supabase.from('products').delete().eq('id', productId);
      }

      showToast(`🗑️ "${productName}" supprimé avec succès !`);
    } catch (err) {
      console.warn('Erreur suppression produit:', err);
      showToast(`🗑️ "${productName}" retiré`);
    }
  }, [studioCustomProducts, targetStoreId, effectiveStoreSlug, showToast]);

  const handleToggleLiveDemo = useCallback(async (product: StoreProductItem, e?: React.MouseEvent) => {
    try {
      if (e && typeof e.stopPropagation === 'function') {
        e.stopPropagation();
      }
      playTapBeep();
      const nextLive = !Boolean(product.hasLiveDemo);
      const existsInCustom = studioCustomProducts.some((p) => p.id === product.id);
      const updated = existsInCustom
        ? studioCustomProducts.map((p) => (p.id === product.id ? { ...p, hasLiveDemo: nextLive } : p))
        : [{ ...product, hasLiveDemo: nextLive }, ...studioCustomProducts];

      setStudioCustomProducts(updated);

      const customKey = `nana_tenant_${targetStoreId}_custom_store_products`;
      localStorage.setItem(customKey, JSON.stringify(updated));

      const invKey = `nana_tenant_${targetStoreId}_inventory`;
      const existingInvRaw = localStorage.getItem(invKey);
      if (existingInvRaw) {
        try {
          const inv: any[] = JSON.parse(existingInvRaw);
          localStorage.setItem(
            invKey,
            JSON.stringify(inv.map((p) => (p.id === product.id ? { ...p, hasLiveDemo: nextLive } : p)))
          );
        } catch {}
      }

      await supabase
        .from('app_registry')
        .upsert({
          key: `products_${targetStoreId}`,
          name: 'store_products',
          tenant_id: targetStoreId,
          module_key: 'products',
          config_json: {
            products: updated,
            updated_at: new Date().toISOString()
          },
          updated_at: new Date().toISOString()
        }, { onConflict: 'key' });

      const cleanSlug = effectiveStoreSlug;
      if (cleanSlug && cleanSlug !== targetStoreId) {
        await supabase
          .from('app_registry')
          .upsert({
            key: `products_${cleanSlug}`,
            name: 'store_products',
            tenant_id: cleanSlug,
            module_key: 'products',
            config_json: {
              products: updated,
              updated_at: new Date().toISOString()
            },
            updated_at: new Date().toISOString()
          }, { onConflict: 'key' });
      }

      showToast(
        nextLive
          ? `🔴 Voir en Direct activé et sauvegardé pour "${product.name}"`
          : `⚪ Voir en Direct désactivé pour "${product.name}"`
      );
    } catch (err) {
      console.warn('Erreur toggle Voir en Direct:', err);
      showToast('❌ Impossible de sauvegarder le statut Voir en Direct');
    }
  }, [studioCustomProducts, targetStoreId, effectiveStoreSlug, showToast]);

  const handleBackToDashboard = useCallback(() => {
    playTapBeep();
    if (onBackToDashboard) {
      onBackToDashboard();
    } else if (onNavigate) {
      onNavigate('/dashboard');
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/dashboard');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, [onBackToDashboard, onNavigate]);

  // 11. Effets secondaires

  // Synchronisation globale du slug dans l'objet window
  useEffect(() => {
    if (typeof window !== 'undefined' && storeSlug) {
      (window as any).storeSlug = storeSlug;
    }
  }, [storeSlug]);

  // Sauvegarde automatique instantanée (localStorage + debounce)
  useEffect(() => {
    if (!targetStoreId) return;
    try {
      setIsAutoSaving(true);
      const now = new Date();
      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      
      const payload = {
        updatedAt: Date.now(),
        timeStr,
        config: draftThemeConfig
      };
      // Persistance strictement isolée par boutique (targetStoreId) — zéro contamination entre essai, agence et commerçant
      localStorage.setItem(`nanasore_auto_draft_${targetStoreId}`, JSON.stringify(payload));
      localStorage.setItem('nanasore_studio_draft_' + targetStoreId, JSON.stringify(draftThemeConfig));

      const lowerTarget = String(targetStoreId || '').toLowerCase();
      const isExplicitSandbox = lowerTarget === 'sandbox' || lowerTarget === 'sandbox-admin' || lowerTarget === 'demo-admin';
      if (isExplicitSandbox) {
        localStorage.setItem('nanasore_studio_draft_sandbox', JSON.stringify({
          updatedAt: Date.now(),
          themeId: activeThemeId,
          config: draftThemeConfig
        }));
        if (allProducts && allProducts.length > 0) {
          localStorage.setItem('nanasore_studio_products_sandbox', JSON.stringify(allProducts));
        }
      }

      setLastAutoSaveTime(timeStr);
      const timer = setTimeout(() => setIsAutoSaving(false), 400);
      return () => clearTimeout(timer);
    } catch (err) {
      console.warn('Erreur auto-save brouillon studio:', err);
    }
  }, [draftThemeConfig, targetStoreId, currentUser?.uid]);

  // Alerte de récupération anti-coupure au montage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(autoDraftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.updatedAt && parsed?.config) {
          const time = parsed.timeStr || new Date(parsed.updatedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
          showToast(`☁️ Brouillon de travail restauré (${time})`);
        }
      }
    } catch {}
  }, [autoDraftKey, showToast]);

  // Écoute de l'événement de sécurité Blueprint
  useEffect(() => {
    const handleSafetyEvent = (e: Event) => {
      const customEvt = e as CustomEvent<{ message: string; previousConfig: ThemeCustomizationConfig }>;
      if (customEvt.detail) {
        setBlueprintSafetyToast(customEvt.detail);
      }
    };
    window.addEventListener('nana:blueprint_safety_toast', handleSafetyEvent as EventListener);
    return () => window.removeEventListener('nana:blueprint_safety_toast', handleSafetyEvent as EventListener);
  }, []);

  // Raccourcis Clavier Globaux (Ctrl+Z / Cmd+Z & Ctrl+Y / Cmd+Shift+Z)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleUndo, handleRedo]);

  // Synchronisation réactive immédiate du style d'en-tête et pied de page
  useEffect(() => {
    const handleHeaderChange = (e: Event) => {
      const customEvt = e as CustomEvent<any>;
      if (customEvt.detail) {
        setDraftThemeConfig(prev => ({
          ...prev,
          headerStyle: customEvt.detail
        }));
      }
    };
    const handleFooterChange = (e: Event) => {
      const customEvt = e as CustomEvent<any>;
      const style = customEvt.detail?.style || customEvt.detail;
      if (style) {
        setDraftThemeConfig(prev => ({
          ...prev,
          footerStyle: style
        }));
      }
    };
    const handleUpdateThemeField = (e: Event) => {
      const customEvt = e as CustomEvent<{ field: string; value: any }>;
      if (!customEvt.detail) return;
      const { field, value } = customEvt.detail;
      setDraftThemeConfig(prev => {
        if (!field) return prev;
        if (field.includes('.')) {
          const parts = field.split('.').filter(Boolean);
          const [parent, ...rest] = parts;
          if (rest.length === 1) {
            const child = rest[0];
            const flatKey = `${parent}${child.charAt(0).toUpperCase() + child.slice(1)}`;
            return {
              ...prev,
              [parent]: {
                ...((prev as any)[parent] || {}),
                [child]: value
              },
              [flatKey]: value
            };
          }
          // Mise à jour profonde (tableaux/objets imbriqués, ex: heroSlides.1.title)
          const nextRoot = Array.isArray((prev as any)[parent]) || /^\d+$/.test(parts[1] || '')
            ? [...(((prev as any)[parent] as any[]) || [])]
            : { ...((prev as any)[parent] || {}) };
          let cursor: any = nextRoot;
          for (let i = 1; i < parts.length - 1; i++) {
            const key = parts[i];
            const nextKey = parts[i + 1];
            const existing = cursor?.[key];
            const isIndex = /^\d+$/.test(nextKey);
            cursor[key] = Array.isArray(existing)
              ? [...existing]
              : typeof existing === 'object' && existing !== null
                ? { ...existing }
                : isIndex
                  ? []
                  : {};
            cursor = cursor[key];
          }
          cursor[parts[parts.length - 1]] = value;
          return {
            ...prev,
            [parent]: nextRoot
          };
        }

        // Si champ plat subBanner1Title / subBanner2Title, alimenter aussi l'objet imbriqué
        const subBannerMatch = field.match(/^(subBanner[12])([A-Z].*)$/);
        if (subBannerMatch) {
          const parent = subBannerMatch[1];
          const rawProp = subBannerMatch[2];
          const child = rawProp.charAt(0).toLowerCase() + rawProp.slice(1);
          return {
            ...prev,
            [field]: value,
            [parent]: {
              ...((prev as any)[parent] || {}),
              [child]: value
            }
          };
        }

        return {
          ...prev,
          [field]: value
        };
      });
    };

    const handleUpdateSectionContent = (e: Event) => {
      const customEvt = e as CustomEvent<{ sectionId: string; field: string; value: any }>;
      if (!customEvt.detail) return;
      const { sectionId, field, value } = customEvt.detail;
      setDraftThemeConfig(prev => {
        const sections = (prev.customSections || []).map(sec => {
          if (sec.id !== sectionId) return sec;
          const isStandardProp = ['title', 'subtitle', 'description', 'visible'].includes(field);
          return {
            ...sec,
            ...(isStandardProp ? { [field]: value } : {}),
            settings: {
              ...(sec.settings || {}),
              [field]: value
            }
          };
        });
        return {
          ...prev,
          customSections: sections
        };
      });
    };

    const handleOpenAccordion = (e: Event) => {
      const customEvt = e as CustomEvent<{ accordionIndex: number }>;
      if (customEvt.detail?.accordionIndex !== undefined) {
        setIsCustomizerOpen(true);
        setActiveCustomizerAccordion(customEvt.detail.accordionIndex);
      }
    };

    const handleConfigureSection = (e: Event) => {
      const customEvt = e as CustomEvent<{ sectionId: string }>;
      if (customEvt.detail?.sectionId) {
        setIsCustomizerOpen(true);
        setSelectedSectionId(customEvt.detail.sectionId);
      }
    };

    window.addEventListener('nana_change_header_style', handleHeaderChange);
    window.addEventListener('nana_change_footer_style', handleFooterChange);
    window.addEventListener('nana_update_theme_field', handleUpdateThemeField);
    window.addEventListener('nana_update_section_content', handleUpdateSectionContent);
    window.addEventListener('nana_open_customizer_accordion', handleOpenAccordion);
    window.addEventListener('nana_configure_custom_section', handleConfigureSection);
    return () => {
      window.removeEventListener('nana_change_header_style', handleHeaderChange);
      window.removeEventListener('nana_change_footer_style', handleFooterChange);
      window.removeEventListener('nana_update_theme_field', handleUpdateThemeField);
      window.removeEventListener('nana_update_section_content', handleUpdateSectionContent);
      window.removeEventListener('nana_open_customizer_accordion', handleOpenAccordion);
      window.removeEventListener('nana_configure_custom_section', handleConfigureSection);
    };
  }, []);

  // Écoute temps réel Supabase Realtime (avec fetch initial) pour synchroniser storeConfig, activeThemeId et themeCustomization
  useEffect(() => {
    if (!targetStoreId) return;

    let isSubscribed = true;

    // 1. Initial Fetch (Supabase app_registry + tenants)
    const initThemeAndStore = async () => {
      try {
        if (!isSubscribed) return;

        // Compléter avec la configuration Supabase app_registry
        const { data: registryData } = await supabase
          .from('app_registry')
          .select('*')
          .eq('tenant_id', targetStoreId)
          .eq('module_key', 'theme_config')
          .maybeSingle();

        if (isSubscribed && registryData?.config_json) {
          const cfg = registryData.config_json;
          const themeId = cfg.activeThemeId || cfg.active_theme_id;
          const recentOptimistic = optimisticThemeRef.current && (Date.now() - optimisticThemeRef.current.timestamp < 15000)
            ? optimisticThemeRef.current.themeId
            : null;
          if (themeId && !recentOptimistic) {
            setStoreConfig(prev => ({
              ...prev,
              active_theme_id: themeId,
              activeThemeId: themeId
            }));
          }
          if (cfg.customConfig) {
            setSavedThemeConfig(cfg.customConfig);
            const localDraft = (() => {
              try {
                return localStorage.getItem(`nana_studio_${targetStoreId}_theme_customization`);
              } catch {
                return null;
              }
            })();
            if (!localDraft) {
              setDraftThemeConfig(cfg.customConfig);
              try {
                localStorage.setItem(`nana_studio_${targetStoreId}_theme_customization`, JSON.stringify(cfg.customConfig));
              } catch {}
            }
          }
        }

        // Charger les produits synchronisés depuis Supabase app_registry (résilient multi-clés : ID, slug, agence non transférée)
        const cleanSlugLookup = String(effectiveStoreSlug || targetStoreId || '').replace(/^store-/, '').trim();
        const candidateKeys = Array.from(
          new Set(
            [
              `products_${targetStoreId}`,
              cleanSlugLookup ? `products_${cleanSlugLookup}` : '',
            ].filter(Boolean)
          )
        );
        const orFilter = [
          ...candidateKeys.map((k) => `key.eq.${k}`),
          `tenant_id.eq.${targetStoreId}`,
          ...(cleanSlugLookup && cleanSlugLookup !== targetStoreId ? [`tenant_id.eq.${cleanSlugLookup}`] : []),
        ].join(',');

        const { data: prodRows } = await supabase
          .from('app_registry')
          .select('config_json, updated_at')
          .eq('module_key', 'products')
          .or(orFilter)
          .order('updated_at', { ascending: false });

        const mergedRemote: InventoryProduct[] = [];
        const seenRemoteIds = new Set<string>();
        if (Array.isArray(prodRows)) {
          for (const row of prodRows) {
            const list = row?.config_json?.products;
            if (Array.isArray(list)) {
              for (const p of list) {
                if (p && p.id && !seenRemoteIds.has(p.id)) {
                  seenRemoteIds.add(p.id);
                  mergedRemote.push(p as InventoryProduct);
                }
              }
            }
          }
        }

        if (isSubscribed && mergedRemote.length > 0) {
          setStudioCustomProducts(prev => {
            const map = new Map<string, InventoryProduct>();
            mergedRemote.forEach((p: InventoryProduct) => { if (p?.id) map.set(p.id, p); });
            prev.forEach(p => { if (p?.id && !map.has(p.id)) map.set(p.id, p); });
            const nextList = Array.from(map.values());
            try {
              localStorage.setItem(`nana_tenant_${targetStoreId}_custom_store_products`, JSON.stringify(nextList));
            } catch {}
            return nextList;
          });
        }
      } catch (initErr) {
        console.warn('[Studio Supabase] Erreur initialisation store/thème:', initErr);
      }
    };

    initThemeAndStore();

    // 2. Écouteur Supabase Realtime (remplace Firestore onSnapshot pour les thèmes)
    const channelName = `studio_theme_sync_${targetStoreId}_${Math.random().toString(36).substring(7)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'app_registry',
          filter: `tenant_id=eq.${targetStoreId}`,
        },
        (payload) => {
          if (!isSubscribed) return;
          const newRecord = payload.new as any;
          if (newRecord && newRecord.module_key === 'theme_config') {
            const cfg = newRecord.config_json;
            const newTheme = cfg?.activeThemeId || cfg?.active_theme_id;
            if (newTheme) {
              setStoreConfig(prev => ({
                ...prev,
                active_theme_id: newTheme,
                activeThemeId: newTheme
              }));
            }
            if (cfg?.customConfig) {
              setSavedThemeConfig(cfg.customConfig);
            }
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log(`[Studio Supabase Realtime] Écouteur actif pour tenant: ${targetStoreId}`);
        }
      });

    return () => {
      isSubscribed = false;
      supabase.removeChannel(channel);
    };
  }, [targetStoreId, currentUser]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-white font-sans select-none overflow-hidden">
      {/* Toast Flottant Studio */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-[2000] bg-emerald-600 text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 border border-emerald-400 animate-in fade-in slide-in-from-top-4 duration-200">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Toast Flottant de Sécurité Blueprint (Anti-Perte de Travail) */}
      {blueprintSafetyToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[2500] bg-blue-600 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-blue-400 animate-in fade-in slide-in-from-top-4 duration-300">
          <span>{blueprintSafetyToast.message}</span>
          <button
            type="button"
            onClick={() => {
              handleConfigChange(blueprintSafetyToast.previousConfig);
              setBlueprintSafetyToast(null);
              showToast('↩️ Ancien design restauré avec succès !');
            }}
            className="bg-white text-blue-700 hover:bg-blue-50 px-2.5 py-1 rounded-xl text-xs font-black shadow-sm transition active:scale-95 cursor-pointer shrink-0"
          >
            ↩️ Revenir à mon design précédent
          </button>
          <button
            type="button"
            onClick={() => setBlueprintSafetyToast(null)}
            className="text-white/80 hover:text-white p-1 text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1. Top Command Bar (Fixe en haut avec retour Dashboard) */}
      <VendorCommandBar
        storeSlug={effectiveStoreSlug}
        storeName={draftThemeConfig.storeName || storeConfig.storeName}
        activeThemeId={activeThemeId}
        viewportMode={viewportMode}
        onViewportChange={setViewportMode}
        isCustomizerOpen={isCustomizerOpen}
        onToggleCustomizer={() => {
          setIsCustomizerOpen(prev => {
            const next = !prev;
            if (next) setMobileActiveSlide('editor');
            return next;
          });
        }}
        onOpenThemes={() => setShowThemeSelectorModal(true)}
        onOpenMarketplace={() => setShowMarketplaceModal(true)}
        onOpenAddProduct={() => {
          setProductToEdit(null);
          setAddProductInitialCard(undefined);
          setShowAddProductModal(true);
        }}
        onOpenQuickCatalog={() => setIsQuickCatalogOpen(true)}
        productCount={allProducts.length}
        onBack={handleBackToDashboard}
        onToast={showToast}
        hasUnsavedChanges={hasUnsavedChanges}
        autoSaveStatus={{
          lastSavedTime: lastAutoSaveTime,
          isSaving: isAutoSaving
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyStack.length > 0}
        canRedo={redoStack.length > 0}
        onOpenPresets={() => setShowPresetsModal(true)}
        savedPresetsCount={draftThemeConfig.savedPresets?.length || 3}
        onOpenSiteSettings={() => setShowSiteSettingsModal(true)}
        subscriptionStatus={studioSubStatus}
        trialDaysLeft={studioTrialDaysLeft}
        onOpenSubscription={() => setShowSubscriptionModal(true)}
      />

      {/* 2.1 Ruban de Bascule / Slide Mobile (Modules & Personnalisation <--> Aperçu Vitrine en Direct) */}
      <div className="md:hidden flex items-center justify-between px-3 py-2 bg-slate-950 border-b border-slate-800 z-30 shrink-0">
        <div className="flex items-center p-1 bg-slate-900 rounded-xl border border-slate-800 w-full shadow-inner">
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setMobileActiveSlide('editor');
              setIsCustomizerOpen(true);
            }}
            className={`flex-1 py-2 px-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mobileActiveSlide === 'editor'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-1 ring-blue-400'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Modules & Personnalisation</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setMobileActiveSlide('preview');
            }}
            className={`flex-1 py-2 px-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mobileActiveSlide === 'preview'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-1 ring-blue-400'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>👁️ Vitrine en Direct</span>
          </button>
        </div>
      </div>

      {/* 2. Zone Workspace Studio : Slider Glissant Gauche / Droite (Modules & Personnalisation <--> Vitrine en Direct) */}
      <div 
        className="flex-1 flex relative overflow-hidden bg-slate-900"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Vue 1 (Mobile & Desktop) : Panneau Latéral (Éditeur / Modules & Personnalisation) */}
        <div 
          className={`h-full z-20 transition-all duration-300 md:block md:w-auto md:flex-initial ${
            mobileActiveSlide === 'editor' 
              ? 'w-full flex-1 block' 
              : 'hidden md:block'
          }`}
        >
          <ConstructorErrorBoundary
            constructorName={activeThemeId === 'theme-blank-custom' ? "Architect (Thème Sur-Mesure)" : "Personnalisateur de Thème"}
            onResetDraft={handleResetTheme}
          >
            {activeThemeId === 'theme-blank-custom' ? (
              <CustomThemeArchitectSidebar
                isOpen={isCustomizerOpen}
                onClose={() => {
                  setIsCustomizerOpen(false);
                  setMobileActiveSlide('preview');
                }}
                config={draftThemeConfig}
                onChange={handleConfigChange}
                products={allProducts}
                categories={categories}
                savedConfig={savedThemeConfig}
                hasUnsavedChanges={hasUnsavedChanges}
                onReset={handleResetTheme}
                onPublish={handlePublishTheme}
                isPublishing={isPublishing}
                selectedSectionId={selectedSectionId}
                onSelectSection={setSelectedSectionId}
                storeSlug={storeConfig.slug || targetStoreId || 'boutique'}
              />
            ) : (
              <ThemeCustomizerSidebar
                isOpen={isCustomizerOpen}
                onClose={() => {
                  setIsCustomizerOpen(false);
                  setMobileActiveSlide('preview');
                }}
                config={draftThemeConfig}
                onChange={handleConfigChange}
                savedConfig={savedThemeConfig}
                hasUnsavedChanges={hasUnsavedChanges}
                products={allProducts}
                onReset={handleResetTheme}
                onPublish={handlePublishTheme}
                isPublishing={isPublishing}
                activeThemeId={activeThemeId}
                initialOpenAccordion={activeCustomizerAccordion}
                onConvertToArchitect={() => {
                  const nowTs = Date.now();
                  const existingCustom = Array.isArray(draftThemeConfig.customSections) && draftThemeConfig.customSections.length > 0
                    ? draftThemeConfig.customSections
                    : [
                        {
                          id: `sec_hero_${nowTs}`,
                          type: 'bento_hero' as const,
                          title: draftThemeConfig.heroTitle || draftThemeConfig.storeName || storeConfig.storeName || 'Bienvenue',
                          subtitle: draftThemeConfig.heroBadgeText || 'COLLECTION OFFICIELLE',
                          visible: true,
                          spacingTop: 'md' as const,
                          spacingBottom: 'md' as const,
                          backgroundStyle: 'default' as const,
                          settings: {
                            layout: 'split',
                            ctaText: draftThemeConfig.heroCtaText || 'Découvrir la boutique',
                            imageUrl: draftThemeConfig.heroBannerImageUrl || storeConfig.bannerImage || '',
                            description: draftThemeConfig.heroDescription || '',
                          },
                        },
                        {
                          id: `sec_catalog_${nowTs + 1}`,
                          type: 'mega_hub_marketplace' as const,
                          title: draftThemeConfig.catalogTitle || 'Catalogue & Offres du Moment',
                          subtitle: 'SÉLECTION BOUTIQUE',
                          visible: true,
                          spacingTop: 'md' as const,
                          spacingBottom: 'md' as const,
                          backgroundStyle: 'default' as const,
                          settings: { columns: 2, showSearch: true, showCategoryFilter: true },
                        },
                        {
                          id: `sec_trust_${nowTs + 2}`,
                          type: 'trust_badges' as const,
                          title: 'Garanties & Paiement Sécurisé',
                          subtitle: 'CONFIANCE',
                          visible: true,
                          spacingTop: 'sm' as const,
                          spacingBottom: 'sm' as const,
                          backgroundStyle: 'default' as const,
                          settings: { layout: 'grid_3' },
                        },
                      ];
                  const nextConvertedConfig = {
                    ...draftThemeConfig,
                    customSections: existingCustom,
                    pageTemplates: {
                      ...(draftThemeConfig.pageTemplates || {}),
                      home: existingCustom,
                    },
                  };
                  handleConfigChange(nextConvertedConfig);
                  setStoreConfig((prev) => {
                    const nextStore = {
                      ...prev,
                      active_theme_id: 'theme-blank-custom',
                      activeThemeId: 'theme-blank-custom',
                    };
                    try {
                      localStorage.setItem(`nana_tenant_${targetStoreId}_active_theme`, 'theme-blank-custom');
                      localStorage.setItem(`nana_tenant_${targetStoreId}_store_config`, JSON.stringify(nextStore));
                      localStorage.setItem(`nana_studio_${targetStoreId}_theme_customization`, JSON.stringify(nextConvertedConfig));
                    } catch {}
                    return nextStore;
                  });
                  void supabase.from('app_registry').upsert({
                    key: `theme_config_${targetStoreId}`,
                    name: 'theme_config',
                    tenant_id: targetStoreId,
                    module_key: 'theme_config',
                    theme_key: 'theme-blank-custom',
                    config_json: {
                      activeThemeId: 'theme-blank-custom',
                      active_theme_id: 'theme-blank-custom',
                      storeSlug: effectiveStoreSlug,
                      customConfig: nextConvertedConfig,
                      updated_at: new Date().toISOString(),
                    },
                    updated_at: new Date().toISOString(),
                  }, { onConflict: 'key' }).then(() => {}, () => {});
                  setIsCustomizerOpen(true);
                  setMobileActiveSlide('editor');
                  showToast('🧱 Thème converti et persisté en Modules Architect OS !');
                }}
              />
            )}
          </ConstructorErrorBoundary>
        </div>

        {/* Vue 2 (Mobile & Desktop) : Aperçu Thème en direct (Conteneur neutre 100% isolé) avec scroll étendu et slide mobile */}
        <main 
          className={`flex-1 overflow-y-auto transition-all duration-300 pb-36 ${
            mobileActiveSlide === 'preview' 
              ? 'w-full flex' 
              : 'hidden md:flex'
          } ${
            viewportMode === 'mobile' 
              ? 'py-4 md:py-8 px-2 md:px-4 justify-center items-start bg-slate-900' 
              : 'w-full bg-white justify-center items-start'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div 
            className={
              viewportMode === 'mobile'
                ? 'w-full max-w-[420px] min-h-[700px] md:h-[840px] rounded-2xl md:rounded-[40px] border-2 md:border-[10px] border-slate-800 bg-white shadow-2xl overflow-y-auto relative shrink-0'
                : 'w-full min-h-full bg-white'
            }
          >
            <ThemeWrapper
              forcedThemeId={activeThemeId}
              storeConfig={{
                ...storeConfig,
                storeName: draftThemeConfig.storeName || storeConfig.storeName,
                whatsappPhone: draftThemeConfig.whatsappNumber || storeConfig.whatsappPhone,
                logoUrl: draftThemeConfig.logoUrl || storeConfig.logoUrl,
                bannerImage: draftThemeConfig.heroBannerImageUrl || storeConfig.bannerImage,
                paymentTickerText: draftThemeConfig.announcementBarText || storeConfig.paymentTickerText,
                showPaymentTicker: draftThemeConfig.announcementBarEnabled !== undefined ? draftThemeConfig.announcementBarEnabled : storeConfig.showPaymentTicker,
                primaryColor: draftThemeConfig.primaryAccentColor || storeConfig.primaryColor,
                active_theme_id: activeThemeId
              }}
              customConfig={draftThemeConfig}
              storeTheme="dark"
              allProducts={allProducts}
              filteredProducts={filteredProducts}
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onClearSearch={() => setSearchQuery('')}
              selectedProduct={selectedProduct}
              onAddToCart={() => showToast('🛒 Article ajouté au panier !')}
              onBuyNow={() => showToast('⚡ Commande directe déclenchée')}
              onOpenCart={() => showToast('🛒 Aperçu du panier (Mode Commerçant)')}
              cartCount={0}
              getProductWhatsAppUrl={() => `https://wa.me/?text=Bonjour`}
              isPublicView={false}
              isStoreAdmin={true}
              isProductEditor={true}
              canDelete={true}
              onDeleteProduct={handleDeleteProduct}
              onToggleLiveDemo={handleToggleLiveDemo}
              isAdminPreview={true}
              isSimulatedMobile={viewportMode === 'mobile'}
              onOpenEditProduct={(product) => {
                setProductToEdit(product);
                setShowAddProductModal(true);
              }}
              onEditProduct={(product, options) => {
                setProductToEdit(product);
                setAddProductInitialCard(options?.initialCard);
                setShowAddProductModal(true);
              }}
              onSelectProduct={(product) => {
                setProductToEdit(product);
                setShowAddProductModal(true);
              }}
              onOpenTunnel={(product) => {
                triggerOpenFunnel(product.linkedFunnelId || product.id, product.name, product);
              }}
              onOpenFunnel={(product, e) => {
                if (e && typeof e.stopPropagation === 'function') {
                  e.stopPropagation();
                }
                triggerOpenFunnel(product.linkedFunnelId || product.id, product.name, product);
              }}
              onPreviewFunnel={(product) => {
                triggerOpenFunnel(product.linkedFunnelId || product.id, product.name, product);
              }}
              onSelectCustomizerSection={(sectionIndex) => {
                setIsCustomizerOpen(true);
                setMobileActiveSlide('editor');
                if (activeThemeId !== 'theme-blank-custom') {
                  setActiveCustomizerAccordion(sectionIndex);
                }
              }}
              onConfigureCustomSection={(sectionId) => {
                setIsCustomizerOpen(true);
                setMobileActiveSlide('editor');
                setSelectedSectionId(sectionId);
              }}
              onDeployBlueprint={(blueprint) => {
                const nowTs = Date.now();
                const resolvedMood =
                  typeof blueprint.moodPreset === 'string'
                    ? THEME_MOOD_PRESETS[blueprint.moodPreset as keyof typeof THEME_MOOD_PRESETS]
                    : blueprint.moodPreset;
                const freshSections = (blueprint.sections || []).map((s: any, idx: number) => ({
                  ...s,
                  id: `sec_${s.type}_${nowTs}_${idx}`,
                }));
                const freshProductSections = blueprint.productPageSections?.map((s: any, idx: number) => ({
                  ...s,
                  id: `sec_pdp_${s.type}_${nowTs}_${idx}`,
                }));
                const freshCollectionSections = blueprint.collectionPageSections?.map((s: any, idx: number) => ({
                  ...s,
                  id: `sec_col_${s.type}_${nowTs}_${idx}`,
                }));
                const freshCartSections = blueprint.cartPageSections?.map((s: any, idx: number) => ({
                  ...s,
                  id: `sec_cart_${s.type}_${nowTs}_${idx}`,
                }));

                setDraftThemeConfig(prev => ({
                  ...prev,
                  ...(resolvedMood ? { customMood: resolvedMood } : {}),
                  customSections: freshSections,
                  ...(freshProductSections ? { productPageSections: freshProductSections } : {}),
                  ...(freshCollectionSections ? { collectionPageSections: freshCollectionSections } : {}),
                  ...(freshCartSections ? { cartPageSections: freshCartSections } : {}),
                  pageTemplates: {
                    ...(prev.pageTemplates || {}),
                    home: freshSections as any,
                    ...(freshProductSections ? { product: freshProductSections as any } : {}),
                    ...(freshCollectionSections ? { collection: freshCollectionSections as any } : {}),
                    ...(freshCartSections ? { cart: freshCartSections as any } : {}),
                  },
                  ...(blueprint.headerStyle ? { headerStyle: blueprint.headerStyle } : {}),
                  ...(blueprint.footerStyle ? { footerStyle: blueprint.footerStyle } : {}),
                }));
                showToast(`⚡ Modèle "${blueprint.name}" déployé avec succès (Accueil + Produit + Collection + Panier) !`);
              }}
              onOpenQuickCatalog={() => setIsQuickCatalogOpen(true)}
              onUpdateCustomSections={(sections) => {
                handleConfigChange({
                  ...draftThemeConfig,
                  customSections: sections,
                  pageTemplates: {
                    ...(draftThemeConfig.pageTemplates || {}),
                    home: sections,
                  },
                });
              }}
              onAddCustomSection={(type) => {
                const next = [
                  ...(draftThemeConfig.customSections || []),
                  {
                    id: `sec-${type}-${Date.now()}`,
                    type,
                    title: "Nouvelle Section",
                    enabled: true,
                    visible: true,
                    config: {}
                  }
                ];
                handleConfigChange({
                  ...draftThemeConfig,
                  customSections: next,
                  pageTemplates: {
                    ...(draftThemeConfig.pageTemplates || {}),
                    home: next,
                  },
                });
                showToast("➕ Nouvelle section ajoutée !");
              }}
              displayBanners={[0, 1, 2]
                .map((idx) => {
                  const slide: any = (draftThemeConfig.heroSlides || [])[idx] || {};
                  const isFirst = idx === 0;
                  return {
                    image: slide.image || (isFirst ? draftThemeConfig.heroBannerImageUrl || storeConfig.bannerImage || '' : ''),
                    badge: slide.badge || (isFirst ? draftThemeConfig.heroSubtitle || 'PROMO EXCLUSIVE' : ''),
                    title: slide.title || (isFirst ? draftThemeConfig.heroTitle || draftThemeConfig.storeName || storeConfig.storeName || 'Vitrine Studio' : ''),
                    subtitle: slide.subtitle || (isFirst ? draftThemeConfig.heroDescription || storeConfig.welcomeText || 'Découvrez notre collection' : ''),
                    ctaText: slide.ctaText || (isFirst ? draftThemeConfig.heroCtaText || '' : ''),
                  };
                })}
              bannerIndex={0}
              bannerScrollRef={{ current: null }}
              onScrollBanner={() => {}}
              onOpenAddProduct={() => {
                setProductToEdit(null);
                setAddProductInitialCard(undefined);
                setShowAddProductModal(true);
              }}
              onOpenThemeSelector={() => setShowThemeSelectorModal(true)}
            />
          </div>

          {/* Bouton Flottant Mobile pour rebasculer d'un clic vers l'Éditeur */}
          <div className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setMobileActiveSlide('editor');
                setIsCustomizerOpen(true);
              }}
              className="px-5 py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-2xl shadow-blue-600/50 flex items-center gap-2 border border-blue-400 active:scale-95 transition-all cursor-pointer select-none"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Modifier les Modules</span>
            </button>
          </div>
        </main>
      </div>

      {/* 3. Modales du Studio */}
      {showThemeSelectorModal && (
        <ThemeSelectorModal
          isOpen={showThemeSelectorModal}
          onClose={() => setShowThemeSelectorModal(false)}
          currentThemeId={activeThemeId}
          targetStoreId={targetStoreId}
          onThemeActivated={async (newThemeId) => {
            optimisticThemeRef.current = { themeId: newThemeId, timestamp: Date.now() };
            const prefix = getThemeRoutePrefix(newThemeId);
            if (newThemeId === 'theme-blank-custom') {
              setDraftThemeConfig(prev => ({
                ...prev,
                customSections: []
              }));
            }
            setStoreConfig(prev => ({ 
              ...prev, 
              active_theme_id: newThemeId, 
              activeThemeId: newThemeId,
              activeThemePrefix: prefix
            }));
            try {
              if (typeof window !== 'undefined' && targetStoreId) {
                localStorage.setItem(`nana_active_theme_id_${targetStoreId}`, newThemeId);
                localStorage.setItem(`nana_boutique_theme_id_${targetStoreId}`, newThemeId);
                localStorage.setItem(`nana_active_theme_prefix_${targetStoreId}`, prefix);
              }

              if (targetStoreId) {
                const currentSlug = storeConfig.slug || storeConfig.storeName || targetStoreId;
                const finalSlug = ensureMandatoryStoreSlug(
                  currentSlug,
                  storeConfig.storeName,
                  isOwnAccountStore ? (currentUser?.email || currentUser?.displayName) : undefined,
                  targetStoreId
                );
                const publicShopUrl = buildPublicShopUrl(finalSlug, { themeId: newThemeId });
                if (typeof window !== 'undefined') {
                  localStorage.setItem(`nana_public_shop_url_${targetStoreId}`, publicShopUrl);
                }

                await ensureAndPersistTenantSlug(
                  targetStoreId,
                  {
                    ...storeConfig,
                    slug: finalSlug,
                    storeSlug: finalSlug,
                    activeThemeId: newThemeId,
                    active_theme_id: newThemeId,
                    themeId: newThemeId,
                    activeThemePrefix: prefix,
                    publicShopUrl: publicShopUrl,
                    themeCustomization: draftThemeConfig,
                    customConfig: draftThemeConfig
                  },
                  currentUser?.uid || targetStoreId,
                  { themeId: newThemeId }
                );
                showToast(`🎨 Thème activé ! Lien public : nsore.shop/${prefix}/${finalSlug}`);
              }
            } catch (err) {
              console.warn('[Studio] Auto-persist theme error:', err);
              showToast("🎨 Thème mis à jour avec succès dans le Studio !");
            }
          }}
        />
      )}

      {showMarketplaceModal && (
        <ThemeMarketplaceModal
          isOpen={showMarketplaceModal}
          onClose={() => setShowMarketplaceModal(false)}
          defaultAuthorName={draftThemeConfig.storeName || storeConfig.storeName || 'Créateur NaNaSwitch'}
          currentProject={{
            title: draftThemeConfig.storeName || storeConfig.storeName || 'Ma Boutique',
            subtitle: draftThemeConfig.heroSubtitle || 'Boutique en ligne',
            slug: effectiveStoreSlug,
            primaryColor: draftThemeConfig.primaryColor || '#f59e0b',
            accentColor: draftThemeConfig.accentColor || '#6366f1',
            bgColor: draftThemeConfig.bgColor || '#0f172a',
            fontFamily: 'Inter',
            borderRadius: 'rounded-2xl',
            pages: [
              { id: 'home', name: 'Accueil' },
              ...(draftThemeConfig.customPages || []).map((p) => ({ id: p.id, name: p.title })),
            ],
            stepsData: {},
            installedExtensions: (draftThemeConfig as any).installedExtensions || {},
          }}
          installedExtensions={(draftThemeConfig as any).installedExtensions || {}}
          onToggleExtension={(ext, enabled) => {
            setDraftThemeConfig((prev: any) => ({
              ...prev,
              installedExtensions: {
                ...(prev.installedExtensions || {}),
                [ext.id]: {
                  ...(prev.installedExtensions?.[ext.id] || {}),
                  enabled,
                },
              },
            }));
            showToast(enabled ? `🧩 Extension "${ext.name}" activée !` : `Extension "${ext.name}" désactivée.`);
          }}
          onUpdateExtensionSetting={(extId, key, value) => {
            setDraftThemeConfig((prev: any) => ({
              ...prev,
              installedExtensions: {
                ...(prev.installedExtensions || {}),
                [extId]: {
                  ...(prev.installedExtensions?.[extId] || {}),
                  [key]: value,
                },
              },
            }));
          }}
          onInstallTheme={async (theme) => {
            const kitSettings: any = theme.themeKit?.settings || {};
            const targetThemeId = kitSettings.nativeThemeId || activeThemeId || 'theme-default';
            const prefix = getThemeRoutePrefix(targetThemeId);

            // Convertir les pages/blocs du ThemeKit en customPages & customSections si Architect OS est utilisé
            const kitPages = Array.isArray(theme.themeKit?.pages) ? theme.themeKit.pages : [];
            const kitSteps = theme.themeKit?.stepsData || {};
            const firstPageBlocks = kitPages[0]?.id && Array.isArray(kitSteps[kitPages[0].id])
              ? kitSteps[kitPages[0].id]
              : [];

            const stripCreatorProductData = (rawData: any) => {
              if (!rawData || typeof rawData !== 'object') return {};
              const cleaned: Record<string, any> = { ...rawData };
              delete cleaned.productId;
              delete cleaned.productIds;
              delete cleaned.selectedProductIds;
              delete cleaned.assignedProductIds;
              delete cleaned.products;
              delete cleaned.catalogProducts;
              delete cleaned.featuredProducts;
              delete cleaned.storeName;
              delete cleaned.storeSlug;
              delete cleaned.whatsappNumber;
              delete cleaned.whatsappPhone;
              return cleaned;
            };

            const mappedSections = firstPageBlocks.length > 0
              ? firstPageBlocks.map((b: any, idx: number) => ({
                  id: b.id || `mkt_sec_${Date.now()}_${idx}`,
                  type: (b.type === 'hero' || b.type === 'hero_live_masterclass' || b.type === 'hero_studio_showcase_3d')
                    ? 'bento_hero'
                    : b.type === 'faq' || b.type === 'faq_webinar'
                      ? 'smart_faq_concierge'
                      : 'smart_masonry_grid',
                  title: b.data?.title || b.name || `Section ${idx + 1}`,
                  subtitle: b.data?.subtitle || b.data?.description || '',
                  visible: true,
                  spacingTop: 'md' as const,
                  spacingBottom: 'md' as const,
                  backgroundStyle: 'default' as const,
                  settings: stripCreatorProductData(b.data),
                }))
              : undefined;

            const mappedCustomPages = kitPages.length > 1
              ? kitPages.slice(1).map((p: any, pIdx: number) => ({
                  id: p.id || `mkt_page_${Date.now()}_${pIdx}`,
                  title: p.name || `Page ${pIdx + 2}`,
                  slug: String(p.name || `page-${pIdx + 2}`).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  visibleInNav: true,
                  sections: [],
                }))
              : undefined;

            setDraftThemeConfig((prev: any) => ({
              ...prev,
              // Conserver strictement le nom et l'identité de la boutique du commerçant (ne jamais écraser par le thème d'essai/agence)
              storeName: prev.storeName || storeConfig.storeName,
              heroTitle: kitSettings.funnelTitle || prev.heroTitle,
              heroSubtitle: kitSettings.funnelSubtitle || prev.heroSubtitle,
              primaryColor: kitSettings.primaryColor || prev.primaryColor,
              accentColor: kitSettings.accentColor || prev.accentColor,
              bgColor: kitSettings.bgColor || prev.bgColor,
              headerStyle: kitSettings.headerStyle || prev.headerStyle,
              footerStyle: kitSettings.footerStyle || prev.footerStyle,
              ...(mappedSections && targetThemeId === 'theme-blank-custom' ? { customSections: mappedSections } : {}),
              ...(mappedCustomPages && targetThemeId === 'theme-blank-custom' ? { customPages: mappedCustomPages } : {}),
              installedExtensions: {
                ...(prev.installedExtensions || {}),
                ...(kitSettings.installedExtensions || {}),
              },
            }));

            optimisticThemeRef.current = { themeId: targetThemeId, timestamp: Date.now() };
            setStoreConfig((prev) => ({
              ...prev,
              active_theme_id: targetThemeId,
              activeThemeId: targetThemeId,
              activeThemePrefix: prefix,
            }));

            try {
              if (typeof window !== 'undefined' && targetStoreId) {
                localStorage.setItem(`nana_active_theme_id_${targetStoreId}`, targetThemeId);
                localStorage.setItem(`nana_boutique_theme_id_${targetStoreId}`, targetThemeId);
                localStorage.setItem(`nana_active_theme_prefix_${targetStoreId}`, prefix);
              }
              if (targetStoreId) {
                const finalSlug = ensureMandatoryStoreSlug(
                  storeConfig.slug || storeConfig.storeName || targetStoreId,
                  storeConfig.storeName,
                  isOwnAccountStore ? (currentUser?.email || currentUser?.displayName) : undefined,
                  targetStoreId
                );
                const publicShopUrl = buildPublicShopUrl(finalSlug, { themeId: targetThemeId });
                await ensureAndPersistTenantSlug(
                  targetStoreId,
                  {
                    ...storeConfig,
                    slug: finalSlug,
                    storeSlug: finalSlug,
                    activeThemeId: targetThemeId,
                    active_theme_id: targetThemeId,
                    themeId: targetThemeId,
                    activeThemePrefix: prefix,
                    publicShopUrl,
                    themeCustomization: draftThemeConfig,
                    customConfig: draftThemeConfig,
                  },
                  currentUser?.uid || targetStoreId,
                  { themeId: targetThemeId }
                );
              }
            } catch {}

            setShowMarketplaceModal(false);
            setIsCustomizerOpen(true);
            setMobileActiveSlide('editor');
            showToast(`🏪 Thème "${theme.name}" activé et prêt à être personnalisé !`);
          }}
          onNotify={(msg) => showToast(msg)}
        />
      )}

      {showAddProductModal && (
        <AddProductModal
          isOpen={showAddProductModal}
          onClose={() => {
            try {
              localStorage.removeItem(`nana_add_product_modal_open_${targetStoreId || 'default'}`);
              localStorage.removeItem(`nana_add_product_modal_open_${storeId || 'default'}`);
            } catch {}
            setShowAddProductModal(false);
            setProductToEdit(null);
            setAddProductInitialCard(undefined);
          }}
          storeId={targetStoreId}
          storeSlug={effectiveStoreSlug}
          currentUser={currentUser}
          subscription={subscription}
          availableProducts={allProducts}
          productToEdit={productToEdit}
          initialCard={addProductInitialCard}
          onProductAdded={(newProduct: InventoryProduct) => {
            setShowAddProductModal(false);
            const wasEditing = Boolean(productToEdit);
            setProductToEdit(null);
            setAddProductInitialCard(undefined);
            // Mettre à jour l'état local du Studio sans écraser les autres produits
            setStudioCustomProducts(prev => [newProduct, ...prev.filter(p => p.id !== newProduct.id)]);
            // Synchronisation avec App.tsx et la Caisse POS
            if (onAddInventoryProduct) {
              onAddInventoryProduct(newProduct);
            }
            showToast(wasEditing ? "✅ Produit mis à jour avec succès !" : "✅ Produit ajouté avec succès !");
          }}
          onProductUpdated={(updatedProduct: InventoryProduct) => {
            setShowAddProductModal(false);
            setProductToEdit(null);
            setAddProductInitialCard(undefined);
            setStudioCustomProducts(prev => [updatedProduct, ...prev.filter(p => p.id !== updatedProduct.id)]);
            if (onAddInventoryProduct) {
              onAddInventoryProduct(updatedProduct);
            }
            showToast("✅ Produit mis à jour avec succès !");
          }}
        />
      )}

      {/* 4. Tiroir Rapide Catalogue Produits */}
      <QuickCatalogDrawer
        isOpen={isQuickCatalogOpen}
        onClose={() => setIsQuickCatalogOpen(false)}
        products={allProducts}
        storeSlug={effectiveStoreSlug}
        onEditProduct={(product, initialCard) => {
          setProductToEdit(product);
          setAddProductInitialCard(initialCard);
          setIsQuickCatalogOpen(false);
          setShowAddProductModal(true);
        }}
        onAddNew={() => {
          setProductToEdit(null);
          setAddProductInitialCard(undefined);
          setIsQuickCatalogOpen(false);
          setShowAddProductModal(true);
        }}
        onDeleteProduct={handleDeleteProduct}
        onPreviewFunnel={(product) => {
          triggerOpenFunnel(product.linkedFunnelId || product.id, product.name, product);
        }}
        onToast={showToast}
        storeId={targetStoreId}
      />

      {/* 4.5 Modale Paramètres du Site Pro (SEO, Collecte Emailing, Pixels, Domaine, Légal) */}
      <ThemeSiteSettingsModal
        isOpen={showSiteSettingsModal}
        onClose={() => setShowSiteSettingsModal(false)}
        config={draftThemeConfig}
        storeName={storeConfig.storeName}
        storeSlug={effectiveStoreSlug}
        kycStatus={universeKycStatus}
        onOpenUniverseKyc={() => setShowUniverseKycModal(true)}
        onSave={async (updatedConfig) => {
          handleConfigChange(updatedConfig);
          setSavedThemeConfig(updatedConfig);
          try {
            localStorage.setItem(`nana_studio_${targetStoreId}_theme_customization`, JSON.stringify(updatedConfig));
          } catch {}
          try {
            const { error: siteSaveErr } = await supabase.from('app_registry').upsert({
              key: `theme_config_${targetStoreId}`,
              name: 'theme_config',
              tenant_id: targetStoreId,
              module_key: 'theme_config',
              theme_key: activeThemeId,
              config_json: {
                activeThemeId,
                active_theme_id: activeThemeId,
                storeSlug: effectiveStoreSlug,
                customConfig: updatedConfig,
                updated_at: new Date().toISOString()
              },
              updated_at: new Date().toISOString()
            }, { onConflict: 'key' });
            if (siteSaveErr) {
              showToast(`❌ Erreur sauvegarde Supabase : ${siteSaveErr.message}`);
              return;
            }
          } catch (e: any) {
            showToast(`❌ Erreur sauvegarde Supabase : ${e?.message || 'inconnue'}`);
            return;
          }
          showToast('Paramètres du thème enregistrés et appliqués !');
        }}
      />

      {/* 5. Modale Mes Thèmes & Variantes Sauvegardées (Theme Vault) */}
      {showPresetsModal && (
        <ThemePresetsAndDraftManager
          isOpen={showPresetsModal}
          onClose={() => setShowPresetsModal(false)}
          currentConfig={draftThemeConfig}
          storeSlug={effectiveStoreSlug}
          storeId={targetStoreId}
          onApplyPreset={(preset) => {
            const nextConf = preset.configSnapshot || preset.config || draftThemeConfig;
            handleConfigChange(nextConf);
            setShowPresetsModal(false);
          }}
          onSavePresetsList={(updatedPresets) => {
            handleConfigChange({
              ...draftThemeConfig,
              savedPresets: updatedPresets
            });
          }}
          onToast={showToast}
        />
      )}

      {/* 6. Modales Légales, Garanties & Suivi de Commande Client */}
      <StoreLegalAndTrackingModals
        storeName={draftThemeConfig.storeName || storeConfig.storeName}
        whatsappNumber={draftThemeConfig.whatsappNumber || storeConfig.whatsappPhone}
        footerAddress={draftThemeConfig.footerAddress}
        storeSlug={effectiveStoreSlug}
        merchantId={targetStoreId}
        customConfig={draftThemeConfig}
      />

      {/* 6.bis Modale KYC de création d'Univers Marchand depuis les Paramètres du Studio */}
      <UniverseKycModal
        isOpen={showUniverseKycModal}
        onClose={() => setShowUniverseKycModal(false)}
        kycForm={universeKycForm}
        setKycForm={setUniverseKycForm}
        onSubmit={handleUniverseKycSubmit}
        submitting={universeKycSubmitting}
      />

      {/* 7. Modale Abonnement Studio (réutilise directement TabPricing du dashboard Nanasore sans quitter le Studio) */}
      <StudioSubscriptionModal
        isOpen={showSubscriptionModal}
        onClose={() => setShowSubscriptionModal(false)}
        app={studioAppAdapter}
        onUpdateApp={(updated) => {
          const st = String(updated?.subscription?.status || '').toUpperCase();
          if (st === 'ACTIVE') {
            setStudioSubStatus('active');
            setStudioTrialDaysLeft(0);
          }
        }}
        showToast={(msg) => showToast(msg)}
        onSaveDraftBeforeRedirect={() => ({
          storeId: targetStoreId,
          storeSlug: effectiveStoreSlug,
          draftThemeConfig,
        })}
        subscriptionStatus={studioSubStatus}
        trialDaysLeft={studioTrialDaysLeft}
      />
    </div>
  );
};

export default StoreStudioPage;

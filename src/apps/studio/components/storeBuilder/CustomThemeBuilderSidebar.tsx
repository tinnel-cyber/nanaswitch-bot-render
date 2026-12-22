import React, { useState } from 'react';
import { 
  Sparkles, 
  X, 
  ArrowUp, 
  ArrowDown, 
  Trash2, 
  Plus, 
  Zap, 
  Layers, 
  Palette, 
  Tag, 
  Eye, 
  EyeOff, 
  Settings2, 
  ChevronRight, 
  ChevronDown, 
  Check, 
  RotateCcw, 
  Save, 
  ShoppingBag,
  Sliders,
  Type,
  LayoutGrid
} from 'lucide-react';
import { 
  ThemeCustomizationConfig, 
  CustomThemeSection, 
  CustomThemeSectionType, 
  CustomThemeMood, 
  CustomThemeButtonStyle,
  StoreTemplateKey,
  CustomProductTemplate,
  CustomStorePage,
  SectionChildBlock,
  SectionChildBlockType
} from '../../../../types';
import { StoreProductItem } from './types';
import { RECOMMENDED_DEFAULT_SECTIONS } from '../../../../themes/blankCustom/ThemeBlankCustom';
import {
  DEFAULT_PDP_CHILD_BLOCKS,
  AVAILABLE_PDP_CHILD_BLOCKS,
  DEFAULT_HERO_CHILD_BLOCKS,
  AVAILABLE_HERO_CHILD_BLOCKS,
  DEFAULT_CART_CHILD_BLOCKS,
  AVAILABLE_CART_CHILD_BLOCKS,
  DEFAULT_GENERIC_CHILD_BLOCKS,
  AVAILABLE_GENERIC_CHILD_BLOCKS,
  DEFAULT_PRODUCT_TEMPLATE_SECTIONS,
  DEFAULT_COLLECTION_TEMPLATE_SECTIONS,
  DEFAULT_CART_TEMPLATE_SECTIONS
} from '../../../../themes/blankCustom/architectModules';
import { ARCHITECT_BLUEPRINTS, ArchitectBlueprint } from '../../../../themes/blankCustom/blueprints';
import { STORE_EXTENSIONS_CATALOG, StoreExtensionDefinition } from '../../../../themes/blankCustom/extensionsCatalog';
import { THEME_MOOD_PRESETS } from '../../../../themes/blankCustom/moodStyles';
import { UltimateCheckout } from '../../../../components/payment/UltimateCheckout';
import { playTapBeep, playValidationBeep } from '../../../../utils/audio';

export interface CustomThemeBuilderSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  config: ThemeCustomizationConfig;
  onChange: (updated: ThemeCustomizationConfig) => void;
  products: StoreProductItem[];
  savedConfig: ThemeCustomizationConfig;
  hasUnsavedChanges: boolean;
  onReset: () => void;
  onPublish: () => Promise<void> | void;
  isPublishing?: boolean;
}

const AVAILABLE_MODULES: Array<{
  type: CustomThemeSectionType;
  title: string;
  badge: string;
  icon: string;
  desc: string;
  defaultTitle: string;
  defaultSubtitle: string;
}> = [
  {
    type: 'hero_split_banner',
    title: 'Bannière Hero Sur-Mesure',
    badge: 'ACCUEIL • CONVERSION',
    icon: '🖼️',
    desc: 'Grand visuel immersif (Split 50/50 ou Plein écran centré), texte fort et bouton direct vers le tunnel à 12 blocs.',
    defaultTitle: 'La Nouvelle Collection Nanasore',
    defaultSubtitle: 'OFFRE EXCLUSIVE • LIVRAISON 24H'
  },
  {
    type: 'spotify_product_shelf',
    title: 'Rail Produits Spotify',
    badge: 'PLAYLIST SOUS LE POUCE',
    icon: '🎧',
    desc: 'Carrousel horizontal ultra-fluide façon hits Spotify avec défilement tactile et boutons d\'achat direct.',
    defaultTitle: '🎧 Les Hits de la Semaine',
    defaultSubtitle: 'Nos meilleures ventes sélectionnées pour vous'
  },
  {
    type: 'product_grid_custom',
    title: 'Grille Catalogue Modulable',
    badge: 'CATALOGUE',
    icon: '📦',
    desc: 'Affichage en 2, 3 ou 4 colonnes avec filtres de catégories et barre de recherche rapide intégrée.',
    defaultTitle: '📦 Tout Notre Catalogue',
    defaultSubtitle: 'Explorez nos articles et commandez en un clic'
  },
  {
    type: 'spotlight_deal_countdown',
    title: 'Offre Flash & Compte à Rebours',
    badge: 'URGENCE & CHRONO',
    icon: '⚡',
    desc: 'Met en vedette 1 produit avec compte à rebours dynamique, jauge de stock et arguments techniques.',
    defaultTitle: '⚡ Offre Flash du Jour',
    defaultSubtitle: 'Stock limité : Tarif garanti jusqu\'à épuisement'
  },
  {
    type: 'video_story_reel',
    title: 'Galerie Vidéos / Démo UGC',
    badge: 'FORMAT REELS / TIKTOK',
    icon: '🎬',
    desc: '3 vidéos verticales immersives ou 1 grand lecteur vidéo avec commande directe sous chaque clip.',
    defaultTitle: '🎬 Démonstrations & Routines Vidéo',
    defaultSubtitle: 'Regardez nos produits en action avant d\'acheter'
  },
  {
    type: 'trust_badges_strip',
    title: 'Bandeau de Réassurance',
    badge: '4 GARANTIES CLÉ',
    icon: '🛡️',
    desc: 'Livraison express, paiement Mobile Money à la réception, support WhatsApp 24/7 et garantie satisfaction.',
    defaultTitle: 'Pourquoi Choisir Notre Boutique ?',
    defaultSubtitle: 'Votre satisfaction garantie à chaque commande'
  },
  {
    type: 'rich_story_banner',
    title: 'Histoire de la Marque & Promo',
    badge: 'BRANDING',
    icon: '📖',
    desc: 'Texte riche + image pour raconter votre histoire, valoriser votre savoir-faire ou promouvoir une collection.',
    defaultTitle: 'Notre Histoire & Nos Engagements',
    defaultSubtitle: 'L\'AUTHENTICITÉ AVANT TOUT'
  },
  {
    type: 'faq_accordion_section',
    title: 'Foire Aux Questions (FAQ)',
    badge: 'LEVÉE DES FREINS',
    icon: '❓',
    desc: '3 à 5 questions/réponses dépliables pour rassurer vos visiteurs avant le passage de commande.',
    defaultTitle: 'Questions Fréquentes',
    defaultSubtitle: 'Tout ce que vous devez savoir avant de commander'
  }
];

export const CustomThemeBuilderSidebar: React.FC<CustomThemeBuilderSidebarProps> = ({
  isOpen,
  onClose,
  config,
  onChange,
  products = [],
  savedConfig,
  hasUnsavedChanges,
  onReset,
  onPublish,
  isPublishing = false
}) => {
  const [activeTab, setActiveTab] = useState<'sections' | 'mood' | 'identity' | 'apps'>('sections');
  const [activeTemplate, setActiveTemplate] = useState<StoreTemplateKey | 'pages'>('home');
  const [activeProductTemplateId, setActiveProductTemplateId] = useState<string | null>(null);
  const [activeCustomPageId, setActiveCustomPageId] = useState<string | null>(null);
  const [newPageTitle, setNewPageTitle] = useState<string>('');
  const [newProductTplName, setNewProductTplName] = useState<string>('');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showBlueprintsModal, setShowBlueprintsModal] = useState<boolean>(false);
  const [checkoutExt, setCheckoutExt] = useState<StoreExtensionDefinition | null>(null);

  if (!isOpen) return null;

  const productTemplates: CustomProductTemplate[] = config.customProductTemplates || [];
  const customPages: CustomStorePage[] = config.customPages || [];
  const selectedProductTemplate = activeProductTemplateId
    ? productTemplates.find((t) => t.id === activeProductTemplateId) || null
    : null;
  const selectedCustomPage = activeCustomPageId
    ? customPages.find((p) => p.id === activeCustomPageId) || customPages[0] || null
    : customPages[0] || null;

  const handleLoadBlueprint = (bp: ArchitectBlueprint) => {
    playValidationBeep();
    const nowTs = Date.now();
    const nextMood = THEME_MOOD_PRESETS[bp.moodPreset];
    const freshHome = bp.sections.map((s, idx) => ({
      ...s,
      id: `sec_${s.type}_${nowTs}_${idx}`,
    })) as unknown as CustomThemeSection[];
    const freshProduct = bp.productPageSections?.map((s, idx) => ({
      ...s,
      id: `sec_pdp_${s.type}_${nowTs}_${idx}`,
    })) as unknown as CustomThemeSection[] | undefined;
    const freshCollection = bp.collectionPageSections?.map((s, idx) => ({
      ...s,
      id: `sec_col_${s.type}_${nowTs}_${idx}`,
    })) as unknown as CustomThemeSection[] | undefined;
    const freshCart = bp.cartPageSections?.map((s, idx) => ({
      ...s,
      id: `sec_cart_${s.type}_${nowTs}_${idx}`,
    })) as unknown as CustomThemeSection[] | undefined;

    onChange({
      ...config,
      customSections: freshHome,
      ...(freshProduct ? { productPageSections: freshProduct as any } : {}),
      ...(freshCollection ? { collectionPageSections: freshCollection as any } : {}),
      ...(freshCart ? { cartPageSections: freshCart as any } : {}),
      pageTemplates: {
        ...(config.pageTemplates || {}),
        home: freshHome,
        ...(freshProduct ? { product: freshProduct } : {}),
        ...(freshCollection ? { collection: freshCollection } : {}),
        ...(freshCart ? { cart: freshCart } : {}),
      },
      ...(nextMood ? { customMood: nextMood } : {}),
      ...(bp.headerStyle ? { headerStyle: bp.headerStyle } : {}),
      ...(bp.footerStyle ? { footerStyle: bp.footerStyle } : {}),
    });
    setEditingSectionId(null);
    setShowBlueprintsModal(false);
  };

  const dispatchTemplatePreview = (
    tpl: StoreTemplateKey | 'pages',
    opts?: { productTemplateId?: string | null; pageSlug?: string | null }
  ) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('nana_studio_switch_template', {
          detail: {
            template: tpl,
            productTemplateId: opts?.productTemplateId ?? null,
            pageSlug: opts?.pageSlug ?? null,
          },
        })
      );
    }
  };

  const handleSwitchTemplate = (tpl: StoreTemplateKey | 'pages') => {
    playTapBeep();
    setActiveTemplate(tpl);
    setActiveTab('sections');
    setEditingSectionId(null);
    if (tpl === 'pages') {
      const targetPage = activeCustomPageId
        ? customPages.find((p) => p.id === activeCustomPageId) || customPages[0]
        : customPages[0];
      if (targetPage && !activeCustomPageId) {
        setActiveCustomPageId(targetPage.id);
      }
      dispatchTemplatePreview('pages', { pageSlug: targetPage?.slug || null });
    } else if (tpl === 'product') {
      dispatchTemplatePreview('product', { productTemplateId: activeProductTemplateId });
    } else {
      dispatchTemplatePreview(tpl);
    }
  };

  const currentSections: CustomThemeSection[] = (() => {
    if (activeTemplate === 'pages') {
      return (selectedCustomPage?.sections as unknown as CustomThemeSection[]) || [];
    }
    const tpls = config.pageTemplates;
    if (activeTemplate === 'product') {
      if (selectedProductTemplate) {
        return (selectedProductTemplate.sections as unknown as CustomThemeSection[]) || [];
      }
      return (tpls?.product && tpls.product.length > 0) ? tpls.product : DEFAULT_PRODUCT_TEMPLATE_SECTIONS;
    }
    if (activeTemplate === 'collection') {
      return (tpls?.collection && tpls.collection.length > 0) ? tpls.collection : DEFAULT_COLLECTION_TEMPLATE_SECTIONS;
    }
    if (activeTemplate === 'cart') {
      return (tpls?.cart && tpls.cart.length > 0) ? tpls.cart : DEFAULT_CART_TEMPLATE_SECTIONS;
    }
    return (tpls?.home && tpls.home.length > 0) ? tpls.home : (config.customSections || []);
  })();

  const handleUpdateSections = (next: CustomThemeSection[]) => {
    if (activeTemplate === 'pages' && selectedCustomPage) {
      onChange({
        ...config,
        customPages: customPages.map((p) =>
          p.id === selectedCustomPage.id ? { ...p, sections: next as any } : p
        ),
      });
      return;
    }
    if (activeTemplate === 'product' && selectedProductTemplate) {
      onChange({
        ...config,
        customProductTemplates: productTemplates.map((t) =>
          t.id === selectedProductTemplate.id ? { ...t, sections: next as any } : t
        ),
      });
      return;
    }
    onChange({
      ...config,
      ...(activeTemplate === 'home' ? { customSections: next } : {}),
      pageTemplates: {
        ...(config.pageTemplates || {}),
        [activeTemplate]: next
      }
    });
  };

  const handleAddSection = (type: CustomThemeSectionType) => {
    playValidationBeep();
    const meta = AVAILABLE_MODULES.find(m => m.type === type);
    const newSection: CustomThemeSection = {
      id: `sec-${type}-${Date.now()}`,
      type,
      title: meta?.defaultTitle || "Nouveau Bloc",
      subtitle: meta?.defaultSubtitle || "",
      enabled: true,
      visible: true,
      config: {}
    };

    const next = [...currentSections, newSection];
    handleUpdateSections(next);
    setShowAddModal(false);
    setEditingSectionId(newSection.id);
  };

  const handleMoveSection = (index: number, direction: 'up' | 'down') => {
    playTapBeep();
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= currentSections.length) return;
    const next = [...currentSections];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    handleUpdateSections(next);
  };

  const handleDeleteSection = (id: string) => {
    playTapBeep();
    const next = currentSections.filter(s => s.id !== id);
    handleUpdateSections(next);
    if (editingSectionId === id) setEditingSectionId(null);
  };

  const handleToggleSectionVisibility = (id: string) => {
    playTapBeep();
    const next = currentSections.map(s => {
      if (s.id === id) {
        return { ...s, visible: s.visible === false ? true : false };
      }
      return s;
    });
    handleUpdateSections(next);
  };

  const handleUpdateSectionData = (id: string, updates: Partial<CustomThemeSection>) => {
    const next = currentSections.map(s => {
      if (s.id === id) {
        return {
          ...s,
          ...updates,
          config: {
            ...(s.config || {}),
            ...(updates.config || {})
          }
        };
      }
      return s;
    });
    handleUpdateSections(next);
  };

  const handleLoadRecommended = () => {
    playValidationBeep();
    handleUpdateSections(RECOMMENDED_DEFAULT_SECTIONS);
  };

  const activeEditingSection = currentSections.find(s => s.id === editingSectionId);

  return (
    <aside 
      className="w-[360px] lg:w-[400px] shrink-0 h-[calc(100vh-64px)] bg-white border-r border-slate-200 flex flex-col shadow-2xl z-40 select-none text-slate-900 animate-in slide-in-from-left duration-200"
      aria-label="Constructeur de sections personnalisées"
    >
      {/* 1. En-Tête du Constructeur (Bleu & Blanc Nanasore) */}
      <div className="h-16 px-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1 rounded-lg bg-blue-100 text-blue-700">
              <Layers className="w-4 h-4" />
            </span>
            <h2 className="text-sm font-black text-slate-900 tracking-tight">
              Architecte de Thème
            </h2>
          </div>
          <p className="text-[10px] font-bold text-blue-600 mt-0.5">
            Page Blanche & Sections Modulaires (0ms)
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            playTapBeep();
            onClose();
          }}
          className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 2. Onglets Navigation Studio (Shopify OS 2.0 & Spotify) */}
      <div className="flex items-center border-b border-slate-200 bg-white text-xs font-bold shrink-0">
        <button
          type="button"
          onClick={() => {
            playTapBeep();
            setActiveTab('sections');
            setEditingSectionId(null);
          }}
          className={`flex-1 py-3 text-center border-b-2 transition flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'sections'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Sections ({currentSections.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapBeep();
            setActiveTab('mood');
            setEditingSectionId(null);
          }}
          className={`flex-1 py-3 text-center border-b-2 transition flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'mood'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>Ambiance & Style</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapBeep();
            setActiveTab('identity');
            setEditingSectionId(null);
          }}
          className={`flex-1 py-3 text-center border-b-2 transition flex items-center justify-center gap-1 cursor-pointer ${
            activeTab === 'identity'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Tag className="w-3.5 h-3.5" />
          <span>Marque</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapBeep();
            setActiveTab('apps');
            setEditingSectionId(null);
          }}
          className={`flex-1 py-3 text-center border-b-2 transition flex items-center justify-center gap-1 cursor-pointer ${
            activeTab === 'apps'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Apps</span>
        </button>
      </div>

      {/* 3. Corps Scrollable du Constructeur */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* ========================================================================= */}
        {/* ONGLET 1 : ARBORESCENCE DES SECTIONS */}
        {/* ========================================================================= */}
        {activeTab === 'sections' && (
          <div className="space-y-4">
            {/* Sélecteur Multi-Templates (Accueil / Page Produit / Collection / Panier / Pages Libres) */}
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
              {[
                { key: 'home' as const, label: '🏠 Accueil' },
                { key: 'product' as const, label: '📦 Produit' },
                { key: 'collection' as const, label: '🗂️ Rayon' },
                { key: 'cart' as const, label: '🛒 Panier' },
                { key: 'pages' as const, label: '📄 Pages' }
              ].map((tpl) => (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => handleSwitchTemplate(tpl.key)}
                  className={`py-1.5 px-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer truncate ${
                    activeTemplate === tpl.key
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            {/* Panneau Multi-Modèles PDP (un modèle spécifique par produit) */}
            {activeTemplate === 'product' && !activeEditingSection && (
              <div className="p-3 rounded-xl border border-indigo-200 bg-indigo-50/60 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-indigo-800 uppercase tracking-wider">
                    📦 Modèle PDP Actif
                  </span>
                  {selectedProductTemplate && (
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        const remaining = productTemplates.filter((t) => t.id !== selectedProductTemplate.id);
                        onChange({ ...config, customProductTemplates: remaining });
                        setActiveProductTemplateId(null);
                        dispatchTemplatePreview('product', { productTemplateId: null });
                      }}
                      className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Supprimer variante
                    </button>
                  )}
                </div>

                <select
                  value={activeProductTemplateId || ''}
                  onChange={(e) => {
                    const nextId = e.target.value || null;
                    playTapBeep();
                    setActiveProductTemplateId(nextId);
                    dispatchTemplatePreview('product', { productTemplateId: nextId });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white text-[11px] font-bold text-slate-800 outline-none"
                >
                  <option value="">Modèle Produit par défaut</option>
                  {productTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      ✨ {t.name} ({t.assignedProductIds.length} produit{t.assignedProductIds.length > 1 ? 's' : ''})
                    </option>
                  ))}
                </select>

                {/* Créer une nouvelle variante PDP */}
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newProductTplName}
                    onChange={(e) => setNewProductTplName(e.target.value)}
                    placeholder="Ex: Fiche Longue VIP..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const label = newProductTplName.trim() || `Modèle PDP #${productTemplates.length + 1}`;
                      playValidationBeep();
                      const baseSections = (
                        config.pageTemplates?.product && config.pageTemplates.product.length > 0
                          ? config.pageTemplates.product
                          : DEFAULT_PRODUCT_TEMPLATE_SECTIONS
                      ).map((s, idx) => ({ ...s, id: `sec_pdp_var_${Date.now()}_${idx}` }));
                      const newTpl: CustomProductTemplate = {
                        id: `pdp_tpl_${Date.now()}`,
                        name: label,
                        assignedProductIds: [],
                        sections: baseSections as any,
                      };
                      onChange({
                        ...config,
                        customProductTemplates: [...productTemplates, newTpl],
                      });
                      setNewProductTplName('');
                      setActiveProductTemplateId(newTpl.id);
                      dispatchTemplatePreview('product', { productTemplateId: newTpl.id });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10.5px] font-bold cursor-pointer shrink-0"
                  >
                    + Créer
                  </button>
                </div>

                {/* Assignation des produits à la variante sélectionnée */}
                {selectedProductTemplate && products.length > 0 && (
                  <div className="pt-2 border-t border-indigo-200/70 space-y-1.5">
                    <span className="text-[10px] font-bold text-indigo-700 block">
                      Produits utilisant « {selectedProductTemplate.name} » :
                    </span>
                    <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                      {products.map((prod) => {
                        const checked = selectedProductTemplate.assignedProductIds.includes(prod.id);
                        return (
                          <label
                            key={prod.id}
                            className="flex items-center gap-2 px-2 py-1 rounded bg-white border border-slate-200 text-[10.5px] cursor-pointer hover:border-indigo-300"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                playTapBeep();
                                const updated = productTemplates.map((t) => {
                                  if (t.id === selectedProductTemplate.id) {
                                    const nextIds = checked
                                      ? t.assignedProductIds.filter((id) => id !== prod.id)
                                      : [...t.assignedProductIds, prod.id];
                                    return { ...t, assignedProductIds: nextIds };
                                  }
                                  // Un produit ne doit appartenir qu'à une variante à la fois
                                  return checked
                                    ? t
                                    : { ...t, assignedProductIds: t.assignedProductIds.filter((id) => id !== prod.id) };
                                });
                                onChange({ ...config, customProductTemplates: updated });
                              }}
                              className="rounded text-indigo-600"
                            />
                            <span className="truncate font-semibold text-slate-700">{prod.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Panneau Pages Libres (/pages/:slug ou ?page=:slug) */}
            {activeTemplate === 'pages' && !activeEditingSection && (
              <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-emerald-800 uppercase tracking-wider">
                    📄 Pages Libres ({customPages.length})
                  </span>
                  {selectedCustomPage && (
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        const remaining = customPages.filter((p) => p.id !== selectedCustomPage.id);
                        onChange({ ...config, customPages: remaining });
                        const nextPage = remaining[0] || null;
                        setActiveCustomPageId(nextPage?.id || null);
                        dispatchTemplatePreview('pages', { pageSlug: nextPage?.slug || null });
                      }}
                      className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Supprimer page
                    </button>
                  )}
                </div>

                {customPages.length > 0 && (
                  <select
                    value={selectedCustomPage?.id || ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const found = customPages.find((p) => p.id === nextId) || null;
                      playTapBeep();
                      setActiveCustomPageId(nextId || null);
                      dispatchTemplatePreview('pages', { pageSlug: found?.slug || null });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white text-[11px] font-bold text-slate-800 outline-none"
                  >
                    {customPages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.published ? '🟢' : '⚪'} {p.title} (?page={p.slug})
                      </option>
                    ))}
                  </select>
                )}

                {selectedCustomPage && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-[10.5px]">
                    <span className="truncate font-mono text-slate-600">
                      ?page={selectedCustomPage.slug}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator !== 'undefined' && navigator.clipboard) {
                            navigator.clipboard.writeText(`?page=${selectedCustomPage.slug}`);
                          }
                          playValidationBeep();
                        }}
                        className="text-emerald-700 font-bold hover:underline cursor-pointer"
                      >
                        Copier lien
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          onChange({
                            ...config,
                            customPages: customPages.map((p) =>
                              p.id === selectedCustomPage.id ? { ...p, published: !p.published } : p
                            ),
                          });
                        }}
                        className="font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        {selectedCustomPage.published ? 'Publiée' : 'Brouillon'}
                      </button>
                    </div>
                  </div>
                )}

                {selectedCustomPage && (
                  <div className="p-2.5 rounded-lg bg-white border border-emerald-200/80 space-y-1.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">
                      🔍 SEO de la Page
                    </span>
                    <input
                      type="text"
                      value={selectedCustomPage.seoTitle || ''}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          customPages: customPages.map((p) =>
                            p.id === selectedCustomPage.id ? { ...p, seoTitle: e.target.value } : p
                          ),
                        })
                      }
                      placeholder={`Titre SEO (max 60 car.) — ${selectedCustomPage.title}`}
                      className="w-full px-2 py-1 rounded border border-slate-200 text-[10.5px] outline-none"
                    />
                    <textarea
                      rows={2}
                      value={selectedCustomPage.seoDescription || ''}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          customPages: customPages.map((p) =>
                            p.id === selectedCustomPage.id ? { ...p, seoDescription: e.target.value } : p
                          ),
                        })
                      }
                      placeholder="Méta-description Google / WhatsApp (max 160 car.)..."
                      className="w-full px-2 py-1 rounded border border-slate-200 text-[10.5px] outline-none resize-none"
                    />
                    <input
                      type="url"
                      value={selectedCustomPage.ogImage || ''}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          customPages: customPages.map((p) =>
                            p.id === selectedCustomPage.id ? { ...p, ogImage: e.target.value } : p
                          ),
                        })
                      }
                      placeholder="URL image de partage OpenGraph (optionnel)"
                      className="w-full px-2 py-1 rounded border border-slate-200 text-[10.5px] outline-none"
                    />
                  </div>
                )}

                {/* Créer une nouvelle page libre */}
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="Ex: À propos, Livraison, Offre..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const title = newPageTitle.trim() || `Page ${customPages.length + 1}`;
                      const baseSlug = title
                        .toLowerCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-+|-+$/g, '') || `page-${Date.now()}`;
                      const uniqueSlug = customPages.some((p) => p.slug === baseSlug)
                        ? `${baseSlug}-${customPages.length + 1}`
                        : baseSlug;
                      playValidationBeep();
                      const newPage: CustomStorePage = {
                        id: `page_${Date.now()}`,
                        slug: uniqueSlug,
                        title,
                        published: true,
                        sections: [
                          {
                            id: `sec_page_hero_${Date.now()}`,
                            type: 'bento_hero',
                            title,
                            subtitle: 'PAGE PERSONNALISÉE',
                            visible: true,
                            spacingTop: 'md',
                            spacingBottom: 'md',
                            backgroundStyle: 'default',
                            settings: { layout: 'center_minimal', ctaText: 'Découvrir' },
                            blocks: DEFAULT_HERO_CHILD_BLOCKS.map((b) =>
                              b.type === 'hero_heading' ? { ...b, settings: { ...b.settings, text: title } } : { ...b }
                            ),
                          },
                        ],
                      };
                      onChange({
                        ...config,
                        customPages: [...customPages, newPage],
                      });
                      setNewPageTitle('');
                      setActiveCustomPageId(newPage.id);
                      dispatchTemplatePreview('pages', { pageSlug: newPage.slug });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer shrink-0"
                  >
                    + Créer
                  </button>
                </div>
              </div>
            )}

            {/* Si un bloc précis est en cours d'édition */}
            {activeEditingSection ? (
              <div className="space-y-4 animate-in fade-in duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <button
                    type="button"
                    onClick={() => setEditingSectionId(null)}
                    className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>← Retour aux sections</span>
                  </button>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-700">
                    {activeEditingSection.type}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Titre de la section :
                    </label>
                    <input
                      type="text"
                      value={activeEditingSection.title || ''}
                      onChange={(e) => handleUpdateSectionData(activeEditingSection.id, { title: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Sous-titre / Badge d'urgence :
                    </label>
                    <input
                      type="text"
                      value={activeEditingSection.subtitle || ''}
                      onChange={(e) => handleUpdateSectionData(activeEditingSection.id, { subtitle: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-blue-500 outline-none"
                    />
                  </div>

                  {/* Contrôles spécifiques au type Hero Split */}
                  {activeEditingSection.type === 'hero_split_banner' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Disposition (Layout) :
                        </label>
                        <select
                          value={activeEditingSection.config?.layout || 'split'}
                          onChange={(e) => handleUpdateSectionData(activeEditingSection.id, {
                            config: { ...activeEditingSection.config, layout: e.target.value }
                          })}
                          className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 outline-none"
                        >
                          <option value="split">Split 50/50 (Texte à gauche, Grande image à droite)</option>
                          <option value="centered">Plein écran centré (Immersif)</option>
                          <option value="compact">Format Compact</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Texte du bouton CTA :
                        </label>
                        <input
                          type="text"
                          value={activeEditingSection.config?.ctaText || 'Commander maintenant'}
                          onChange={(e) => handleUpdateSectionData(activeEditingSection.id, {
                            config: { ...activeEditingSection.config, ctaText: e.target.value }
                          })}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Produit lié au bouton CTA :
                        </label>
                        <select
                          value={activeEditingSection.config?.linkedProductId || ''}
                          onChange={(e) => handleUpdateSectionData(activeEditingSection.id, {
                            config: { ...activeEditingSection.config, linkedProductId: e.target.value }
                          })}
                          className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 outline-none"
                        >
                          <option value="">-- Premier produit du catalogue --</option>
                          {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name} ({p.price.toLocaleString('fr-FR')} F)</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Contrôles spécifiques au type Grille */}
                  {activeEditingSection.type === 'product_grid_custom' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Colonnes sur Grand Écran (Desktop) :
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {[2, 3, 4].map(col => (
                            <button
                              key={col}
                              type="button"
                              onClick={() => handleUpdateSectionData(activeEditingSection.id, {
                                config: { ...activeEditingSection.config, columns: col }
                              })}
                              className={`py-2 rounded-xl font-bold border text-xs transition cursor-pointer ${
                                (activeEditingSection.config?.columns || 3) === col
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {col} Colonnes
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-bold text-slate-700">Barre de recherche rapide</span>
                        <input
                          type="checkbox"
                          checked={activeEditingSection.config?.showSearch ?? true}
                          onChange={(e) => handleUpdateSectionData(activeEditingSection.id, {
                            config: { ...activeEditingSection.config, showSearch: e.target.checked }
                          })}
                          className="w-4 h-4 text-blue-600 rounded"
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700">Filtres par catégories</span>
                        <input
                          type="checkbox"
                          checked={activeEditingSection.config?.showCategories ?? true}
                          onChange={(e) => handleUpdateSectionData(activeEditingSection.id, {
                            config: { ...activeEditingSection.config, showCategories: e.target.checked }
                          })}
                          className="w-4 h-4 text-blue-600 rounded"
                        />
                      </div>
                    </div>
                  )}

                  {/* Contrôles spécifiques au type Spotlight Deal */}
                  {activeEditingSection.type === 'spotlight_deal_countdown' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Produit Vedette Flash :
                        </label>
                        <select
                          value={activeEditingSection.config?.productId || ''}
                          onChange={(e) => handleUpdateSectionData(activeEditingSection.id, {
                            config: { ...activeEditingSection.config, productId: e.target.value }
                          })}
                          className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 outline-none"
                        >
                          <option value="">-- Sélectionner un produit --</option>
                          {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name} ({p.price.toLocaleString('fr-FR')} F)</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Durée du Chrono (Heures) :
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={72}
                          value={activeEditingSection.config?.countdownHours || 12}
                          onChange={(e) => handleUpdateSectionData(activeEditingSection.id, {
                            config: { ...activeEditingSection.config, countdownHours: Number(e.target.value) }
                          })}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Design Encadré (Pixelisation Anti-Casse) */}
                  <div className="pt-3 border-t border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
                        🎨 Design Encadré
                      </span>
                      {activeEditingSection.styleSettings && (
                        <button
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            handleUpdateSectionData(activeEditingSection.id, { styleSettings: undefined });
                          }}
                          className="text-[10px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          ↺ Réinitialiser
                        </button>
                      )}
                    </div>

                    {/* Espacements haut / bas bornés (0..80 px) */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex justify-between text-[10px] font-bold text-slate-600 mb-0.5">
                          <span>Marge Haut</span>
                          <span>{activeEditingSection.styleSettings?.paddingTopPx ?? 0}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={80}
                          step={4}
                          value={activeEditingSection.styleSettings?.paddingTopPx ?? 0}
                          onChange={(e) =>
                            handleUpdateSectionData(activeEditingSection.id, {
                              styleSettings: {
                                ...(activeEditingSection.styleSettings || {}),
                                paddingTopPx: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] font-bold text-slate-600 mb-0.5">
                          <span>Marge Bas</span>
                          <span>{activeEditingSection.styleSettings?.paddingBottomPx ?? 0}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={80}
                          step={4}
                          value={activeEditingSection.styleSettings?.paddingBottomPx ?? 0}
                          onChange={(e) =>
                            handleUpdateSectionData(activeEditingSection.id, {
                              styleSettings: {
                                ...(activeEditingSection.styleSettings || {}),
                                paddingBottomPx: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Arrondi borné (0..32 px) */}
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-600 mb-0.5">
                        <span>Arrondi Conteneur</span>
                        <span>{activeEditingSection.styleSettings?.borderRadiusPx ?? 0}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={32}
                        step={2}
                        value={activeEditingSection.styleSettings?.borderRadiusPx ?? 0}
                        onChange={(e) =>
                          handleUpdateSectionData(activeEditingSection.id, {
                            styleSettings: {
                              ...(activeEditingSection.styleSettings || {}),
                              borderRadiusPx: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>

                    {/* Largeur, Ombre, Alignement */}
                    <div className="grid grid-cols-3 gap-1.5">
                      <select
                        value={activeEditingSection.styleSettings?.maxWidth || 'full'}
                        onChange={(e) =>
                          handleUpdateSectionData(activeEditingSection.id, {
                            styleSettings: {
                              ...(activeEditingSection.styleSettings || {}),
                              maxWidth: e.target.value as 'full' | 'wide' | 'standard' | 'compact',
                            },
                          })
                        }
                        className="px-1.5 py-1 rounded-lg border border-slate-200 bg-white text-[10.5px] font-semibold text-slate-700 outline-none"
                      >
                        <option value="full">100% Large</option>
                        <option value="wide">1440px</option>
                        <option value="standard">1280px</option>
                        <option value="compact">768px</option>
                      </select>

                      <select
                        value={activeEditingSection.styleSettings?.shadow || 'none'}
                        onChange={(e) =>
                          handleUpdateSectionData(activeEditingSection.id, {
                            styleSettings: {
                              ...(activeEditingSection.styleSettings || {}),
                              shadow: e.target.value as 'none' | 'soft' | 'strong',
                            },
                          })
                        }
                        className="px-1.5 py-1 rounded-lg border border-slate-200 bg-white text-[10.5px] font-semibold text-slate-700 outline-none"
                      >
                        <option value="none">Sans ombre</option>
                        <option value="soft">Ombre douce</option>
                        <option value="strong">Ombre forte</option>
                      </select>

                      <select
                        value={activeEditingSection.styleSettings?.textAlign || 'inherit'}
                        onChange={(e) =>
                          handleUpdateSectionData(activeEditingSection.id, {
                            styleSettings: {
                              ...(activeEditingSection.styleSettings || {}),
                              textAlign: e.target.value as 'inherit' | 'left' | 'center' | 'right',
                            },
                          })
                        }
                        className="px-1.5 py-1 rounded-lg border border-slate-200 bg-white text-[10.5px] font-semibold text-slate-700 outline-none"
                      >
                        <option value="inherit">Align. auto</option>
                        <option value="left">Gauche</option>
                        <option value="center">Centré</option>
                        <option value="right">Droite</option>
                      </select>
                    </div>
                  </div>

                  {/* Visibilité Écran de la Section (Mobile / Desktop / Tous) */}
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-slate-600">Visibilité Écran</label>
                    <select
                      value={activeEditingSection.visibility || 'all'}
                      onChange={(e) =>
                        handleUpdateSectionData(activeEditingSection.id, {
                          visibility: e.target.value as 'all' | 'mobile' | 'desktop',
                        })
                      }
                      className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 outline-none"
                    >
                      <option value="all">📱💻 Tous écrans</option>
                      <option value="desktop">💻 Desktop uniquement</option>
                      <option value="mobile">📱 Mobile uniquement</option>
                    </select>
                  </div>

                  {/* Sous-Blocs Enfants Réorganisables (Tous les modules Architect OS) */}
                  {(() => {
                    const isPdpSec = activeEditingSection.type === 'pdp_main_showcase';
                    const isHeroSec =
                      activeEditingSection.type === 'bento_hero' ||
                      activeEditingSection.type === 'hero_split_banner';
                    const isCartSec = activeEditingSection.type === 'cart_main_showcase';

                    const defaultChildBlocks = isPdpSec
                      ? DEFAULT_PDP_CHILD_BLOCKS
                      : isHeroSec
                        ? DEFAULT_HERO_CHILD_BLOCKS
                        : isCartSec
                          ? DEFAULT_CART_CHILD_BLOCKS
                          : DEFAULT_GENERIC_CHILD_BLOCKS;

                    const availableChildBlocks = isPdpSec
                      ? AVAILABLE_PDP_CHILD_BLOCKS
                      : isHeroSec
                        ? AVAILABLE_HERO_CHILD_BLOCKS
                        : isCartSec
                          ? AVAILABLE_CART_CHILD_BLOCKS
                          : AVAILABLE_GENERIC_CHILD_BLOCKS;

                    const childBlocks: SectionChildBlock[] =
                      activeEditingSection.blocks && activeEditingSection.blocks.length > 0
                        ? activeEditingSection.blocks
                        : defaultChildBlocks;

                    const updateBlocks = (nextBlocks: SectionChildBlock[]) => {
                      handleUpdateSectionData(activeEditingSection.id, { blocks: nextBlocks });
                    };

                    return (
                      <div className="space-y-3 pt-3 border-t border-slate-200">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-blue-700 uppercase tracking-wider">
                            🧩 Sous-Blocs Enfants ({childBlocks.length})
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500">
                          Déplacez, masquez ou ajoutez des blocs à l&apos;intérieur de cette section (ex: passer le prix sous le bouton).
                        </p>

                        <div className="space-y-1.5">
                          {childBlocks.map((blk, bIdx) => (
                            <div
                              key={blk.id}
                              className={`p-2 rounded-xl border bg-slate-50 space-y-1.5 ${
                                blk.visible === false ? 'opacity-60 border-dashed border-slate-300' : 'border-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold text-slate-800 truncate flex-1">
                                  {blk.title}
                                </span>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={bIdx === 0}
                                    onClick={() => {
                                      if (bIdx === 0) return;
                                      playTapBeep();
                                      const next = [...childBlocks];
                                      const [m] = next.splice(bIdx, 1);
                                      next.splice(bIdx - 1, 0, m);
                                      updateBlocks(next);
                                    }}
                                    className="p-1 rounded hover:bg-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                                    title="Monter"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={bIdx === childBlocks.length - 1}
                                    onClick={() => {
                                      if (bIdx === childBlocks.length - 1) return;
                                      playTapBeep();
                                      const next = [...childBlocks];
                                      const [m] = next.splice(bIdx, 1);
                                      next.splice(bIdx + 1, 0, m);
                                      updateBlocks(next);
                                    }}
                                    className="p-1 rounded hover:bg-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                                    title="Descendre"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playTapBeep();
                                      updateBlocks(
                                        childBlocks.map((it, i) =>
                                          i === bIdx ? { ...it, visible: it.visible === false ? true : false } : it
                                        )
                                      );
                                    }}
                                    className="p-1 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                                    title={blk.visible === false ? 'Afficher' : 'Masquer'}
                                  >
                                    {blk.visible === false ? <EyeOff className="w-3 h-3 text-amber-500" /> : <Eye className="w-3 h-3" />}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playTapBeep();
                                      updateBlocks(childBlocks.filter((_, i) => i !== bIdx));
                                    }}
                                    className="p-1 rounded hover:bg-rose-100 text-rose-500 cursor-pointer"
                                    title="Supprimer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              {/* Visibilité conditionnelle Mobile / Desktop + Réglages rapides */}
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <select
                                  value={blk.visibility || 'all'}
                                  onChange={(e) =>
                                    updateBlocks(
                                      childBlocks.map((it, i) =>
                                        i === bIdx ? { ...it, visibility: e.target.value as any } : it
                                      )
                                    )
                                  }
                                  className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[10px] font-bold text-slate-700 outline-none"
                                >
                                  <option value="all">📱💻 Tous écrans</option>
                                  <option value="mobile">📱 Mobile uniquement</option>
                                  <option value="desktop">💻 Desktop uniquement</option>
                                </select>

                                {blk.type === 'pdp_buy_buttons' && (
                                  <input
                                    type="text"
                                    value={blk.settings?.ctaLabel || ''}
                                    onChange={(e) =>
                                      updateBlocks(
                                        childBlocks.map((it, i) =>
                                          i === bIdx ? { ...it, settings: { ...(it.settings || {}), ctaLabel: e.target.value } } : it
                                        )
                                      )
                                    }
                                    placeholder="Texte bouton (ex: Commander)"
                                    className="flex-1 min-w-[110px] px-2 py-0.5 rounded border border-slate-200 bg-white text-[10.5px] outline-none"
                                  />
                                )}

                                {blk.type === 'custom_text' && (
                                  <input
                                    type="text"
                                    value={blk.settings?.text || ''}
                                    onChange={(e) =>
                                      updateBlocks(
                                        childBlocks.map((it, i) =>
                                          i === bIdx ? { ...it, settings: { ...(it.settings || {}), text: e.target.value } } : it
                                        )
                                      )
                                    }
                                    placeholder="Votre texte promo..."
                                    className="flex-1 min-w-[120px] px-2 py-0.5 rounded border border-slate-200 bg-white text-[10.5px] outline-none"
                                  />
                                )}

                                {blk.type === 'pdp_vendor_audio' && (
                                  <div className="w-full grid grid-cols-2 gap-1 pt-1">
                                    <input
                                      type="text"
                                      value={blk.settings?.label || ''}
                                      onChange={(e) =>
                                        updateBlocks(
                                          childBlocks.map((it, i) =>
                                            i === bIdx ? { ...it, settings: { ...(it.settings || {}), label: e.target.value } } : it
                                          )
                                        )
                                      }
                                      placeholder="Écoutez l'audio"
                                      className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[10.5px] outline-none"
                                    />
                                    <input
                                      type="url"
                                      value={blk.settings?.audioUrl || ''}
                                      onChange={(e) =>
                                        updateBlocks(
                                          childBlocks.map((it, i) =>
                                            i === bIdx ? { ...it, settings: { ...(it.settings || {}), audioUrl: e.target.value } } : it
                                          )
                                        )
                                      }
                                      placeholder="URL audio (.mp3/.ogg)"
                                      className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[10.5px] outline-none"
                                    />
                                  </div>
                                )}

                                {(blk.type === 'cart_promo_note' ||
                                  blk.type === 'hero_badge' ||
                                  blk.type === 'hero_heading' ||
                                  blk.type === 'hero_subheading' ||
                                  blk.type === 'section_badge' ||
                                  blk.type === 'section_heading' ||
                                  blk.type === 'section_subheading') && (
                                  <div className="pt-1.5 mt-1.5 border-t border-slate-100 flex flex-col gap-1 w-full">
                                    <input
                                      type="text"
                                      value={blk.settings?.text || ''}
                                      onChange={(e) =>
                                        updateBlocks(
                                          childBlocks.map((b, i) =>
                                            i === bIdx ? { ...b, settings: { ...(b.settings || {}), text: e.target.value } } : b
                                          )
                                        )
                                      }
                                      placeholder="Texte personnalisé..."
                                      className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[10.5px] outline-none"
                                    />
                                  </div>
                                )}

                                {(blk.type === 'cart_checkout_cta' || blk.type === 'hero_cta' || blk.type === 'custom_cta') && (
                                  <div className="pt-1.5 mt-1.5 border-t border-slate-100 flex flex-col gap-1 w-full">
                                    <input
                                      type="text"
                                      value={blk.settings?.ctaLabel || ''}
                                      onChange={(e) =>
                                        updateBlocks(
                                          childBlocks.map((b, i) =>
                                            i === bIdx ? { ...b, settings: { ...(b.settings || {}), ctaLabel: e.target.value } } : b
                                          )
                                        )
                                      }
                                      placeholder="Libellé du bouton..."
                                      className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[10.5px] outline-none"
                                    />
                                  </div>
                                )}

                                {blk.type === 'custom_audio_note' && (
                                  <div className="pt-1.5 mt-1.5 border-t border-slate-100 flex flex-col gap-1 w-full">
                                    <input
                                      type="url"
                                      value={blk.settings?.audioUrl || ''}
                                      onChange={(e) =>
                                        updateBlocks(
                                          childBlocks.map((b, i) =>
                                            i === bIdx ? { ...b, settings: { ...(b.settings || {}), audioUrl: e.target.value } } : b
                                          )
                                        )
                                      }
                                      placeholder="URL audio (.mp3/.ogg)"
                                      className="px-2 py-0.5 rounded border border-slate-200 bg-white text-[10.5px] outline-none"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Ajouter un nouveau sous-bloc */}
                        <div>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              const chosenType = e.target.value as SectionChildBlockType;
                              if (!chosenType) return;
                              const meta = availableChildBlocks.find((b) => b.type === chosenType);
                              if (!meta) return;
                              playValidationBeep();
                              const newBlk: SectionChildBlock = {
                                id: `blk_${chosenType}_${Date.now()}`,
                                type: chosenType,
                                title: meta.title,
                                visible: true,
                                visibility: 'all',
                                settings: { ...(meta.defaultSettings || {}) }
                              };
                              updateBlocks([...childBlocks, newBlk]);
                              e.target.value = '';
                            }}
                            className="w-full px-2.5 py-2 rounded-xl border border-dashed border-blue-400 bg-blue-50/70 text-blue-700 font-bold text-[11px] cursor-pointer outline-none"
                          >
                            <option value="">+ Ajouter un sous-bloc enfant...</option>
                            {availableChildBlocks.map((b) => (
                              <option key={b.type} value={b.type}>
                                {b.icon} {b.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            ) : (
              <>
                {/* Bouton d'Ajout Principal */}
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setShowAddModal(true);
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 cursor-pointer transition active:scale-95"
                >
                  <Plus className="w-4 h-4 stroke-[3]" />
                  <span>+ Ajouter une Section</span>
                </button>

                {/* Bouton Blueprints 1-Clic (Accueil + PDP + Collection + Panier) */}
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setShowBlueprintsModal(true);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer transition active:scale-95"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-300" />
                  <span>⚡ Blueprints Complets (1 Clic)</span>
                </button>

                {/* Bouton Charger Template si vide */}
                {currentSections.length === 0 && (
                  <button
                    type="button"
                    onClick={handleLoadRecommended}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <span>⚡ Charger la structure recommandée</span>
                  </button>
                )}

                {/* Liste Ordonnée des Sections */}
                <div className="space-y-2 pt-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    Sections de votre boutique ({currentSections.length}) :
                  </span>

                  {currentSections.map((sec, sIdx) => {
                    const meta = AVAILABLE_MODULES.find(m => m.type === sec.type);
                    const isVisible = sec.visible !== false;

                    return (
                      <div
                        key={sec.id || sIdx}
                        className={`p-3 rounded-2xl border transition flex items-center justify-between gap-3 bg-white ${
                          isVisible
                            ? 'border-slate-200 hover:border-blue-400 hover:shadow-sm'
                            : 'border-slate-200/60 bg-slate-50 opacity-60'
                        }`}
                      >
                        <div 
                          onClick={() => setEditingSectionId(sec.id)}
                          className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
                        >
                          <span className="text-lg shrink-0">{meta?.icon || '📦'}</span>
                          <div className="min-w-0">
                            <h4 className="font-bold text-xs text-slate-900 truncate">
                              {sec.title || meta?.title}
                            </h4>
                            <span className="text-[10px] text-slate-400 font-medium">
                              #{sIdx + 1} • {meta?.badge}
                            </span>
                          </div>
                        </div>

                        {/* Actions Rapides sur la Ligne */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={sIdx === 0}
                            onClick={() => handleMoveSection(sIdx, 'up')}
                            className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                              sIdx === 0 ? 'text-slate-300' : 'text-slate-600 hover:bg-slate-100'
                            }`}
                            title="Monter"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={sIdx === currentSections.length - 1}
                            onClick={() => handleMoveSection(sIdx, 'down')}
                            className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                              sIdx === currentSections.length - 1 ? 'text-slate-300' : 'text-slate-600 hover:bg-slate-100'
                            }`}
                            title="Descendre"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleSectionVisibility(sec.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition cursor-pointer"
                            title={isVisible ? "Masquer" : "Afficher"}
                          >
                            {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-amber-500" />}
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditingSectionId(sec.id)}
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                            title="Configurer"
                          >
                            <Settings2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteSection(sec.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* ONGLET 2 : AMBIANCE & PALETTES AUTONOMES (SANS NOIR) */}
        {/* ========================================================================= */}
        {activeTab === 'mood' && (
          <div className="space-y-6">
            <div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                1. Palettes Autonomes & Modernes (Sans Noir) :
              </span>

              <div className="space-y-2.5">
                {[
                  {
                    id: 'nanasore-royal' as const,
                    name: 'Ivoire Royal & Cobalt',
                    desc: 'Fond ivoire lumineux, typographie nette et Bleu Royal #2563EB',
                    colors: ['#2563EB', '#F8FAFC', '#1E40AF'],
                    isOfficial: true
                  },
                  {
                    id: 'pearl-emerald' as const,
                    name: 'Albâtre & Émeraude',
                    desc: 'Clair moderne, accents sarcelle et contraste émeraude profond',
                    colors: ['#0D9488', '#F4FBF9', '#064E3B']
                  },
                  {
                    id: 'hermes-sand' as const,
                    name: 'Sable Champagne & Terracotta',
                    desc: 'Tons chauds, élégance végétale et sérénité organique',
                    colors: ['#FAF6F0', '#C25E00', '#E7E1D8']
                  },
                  {
                    id: 'cashmere-violet' as const,
                    name: 'Cachemire & Lavande',
                    desc: 'Douceur cachemire et accents violet créatif haute conversion',
                    colors: ['#F6F4FA', '#7C3AED', '#2E1065']
                  },
                  {
                    id: 'rose-couture' as const,
                    name: 'Rose Poudré & Rubis',
                    desc: 'Idéal cosmétiques, mode et soins avec contraste bordeaux lisible',
                    colors: ['#FFF7F9', '#E11D48', '#4C0519']
                  },
                  {
                    id: 'sapphire-ocean' as const,
                    name: 'Saphir Océan & Azur',
                    desc: 'Profond sans noir (#0C192C) avec dégradés azur lumineux',
                    colors: ['#0C192C', '#0284C7', '#38BDF8']
                  },
                  {
                    id: 'imperial-plum' as const,
                    name: 'Pourpre Impérial & Ambre',
                    desc: 'Velours prune royal (#1A102E) et éclats ambre doré',
                    colors: ['#1A102E', '#9333EA', '#F59E0B']
                  },
                  {
                    id: 'emerald-botanic' as const,
                    name: 'Forêt Boréale & Menthe',
                    desc: 'Pin boréal profond (#091E1A) et accents émeraude vivifiants',
                    colors: ['#091E1A', '#10B981', '#6EE7B7']
                  }
                ].map((item) => {
                  const currentPresetId = typeof config.customMood === 'object' ? config.customMood?.presetId : config.customMood;
                  const isSelected = (currentPresetId || 'nanasore-royal') === item.id;

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        playTapBeep();
                        onChange({
                          ...config,
                          customMood: {
                            presetId: item.id,
                            bgColor: item.colors[1],
                            surfaceColor: '#FFFFFF',
                            textColor: '#0F172A',
                            mutedTextColor: '#475569',
                            accentColor: item.colors[0],
                            buttonRadius: 'xl',
                            fontPairing: 'modern-sans'
                          }
                        });
                      }}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900">
                            {item.name}
                          </span>
                          {item.isOfficial && (
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-600 text-white">
                              Défaut Nanasore
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 leading-snug">
                          {item.desc}
                        </p>
                      </div>

                      {/* Pastilles de couleur d'ambiance */}
                      <div className="flex items-center gap-1 shrink-0">
                        {item.colors.map((c, cIdx) => (
                          <span 
                            key={cIdx} 
                            className="w-4 h-4 rounded-full border border-black/10 shadow-xs" 
                            style={{ backgroundColor: c }} 
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Forme des Boutons */}
            <div className="pt-2 border-t border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                2. Style des Boutons CTA :
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'rounded-xl' as CustomThemeButtonStyle, label: 'Arrondis Modernes' },
                  { id: 'rounded-full' as CustomThemeButtonStyle, label: 'Pilules (Spotify)' },
                  { id: 'rounded-none' as CustomThemeButtonStyle, label: 'Carrés Nets' }
                ].map(style => {
                  const isSelected = (config.customButtonStyle || 'rounded-xl') === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        onChange({ ...config, customButtonStyle: style.id });
                      }}
                      className={`py-2 px-1 text-center font-bold text-[11px] border transition cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {style.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* ONGLET 3 : IDENTITÉ, CONTACT & BARRE D'ANNONCE */}
        {/* ========================================================================= */}
        {activeTab === 'identity' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Nom officiel de la boutique :
              </label>
              <input
                type="text"
                value={config.storeName || ''}
                onChange={(e) => onChange({ ...config, storeName: e.target.value })}
                placeholder="Ex: Élégance Abidjan"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Slogan / Tagline :
              </label>
              <input
                type="text"
                value={config.storeTagline || ''}
                onChange={(e) => onChange({ ...config, storeTagline: e.target.value })}
                placeholder="Ex: Mode & Accessoires Haut de Gamme"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Numéro WhatsApp Commandes :
              </label>
              <input
                type="tel"
                value={config.whatsappNumber || ''}
                onChange={(e) => onChange({ ...config, whatsappNumber: e.target.value })}
                placeholder="+225 07 00 00 00"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Texte du bandeau d'annonce supérieur :
              </label>
              <textarea
                rows={2}
                value={config.announcementBarText || ''}
                onChange={(e) => onChange({ ...config, announcementBarText: e.target.value })}
                placeholder="🔥 Livraison Express 24-48h • Paiement Mobile Money & Cash"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-blue-500 outline-none resize-none"
              />
            </div>

            {/* Multi-Devises Vitrine */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-800 block">
                    💱 Multi-Devises Vitrine
                  </span>
                  <span className="text-[10px] text-slate-500">
                    Permet aux visiteurs de convertir les prix (FCFA, EUR, USD, GHS, NGN).
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(config.multiCurrency?.enabled)}
                  onChange={(e) => {
                    playTapBeep();
                    onChange({
                      ...config,
                      multiCurrency: {
                        ...(config.multiCurrency || {}),
                        enabled: e.target.checked,
                        defaultCurrency: config.multiCurrency?.defaultCurrency || 'FCFA',
                      },
                    });
                  }}
                  className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                />
              </div>

              {config.multiCurrency?.enabled && (
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                    Devise affichée par défaut :
                  </label>
                  <select
                    value={config.multiCurrency?.defaultCurrency || 'FCFA'}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        multiCurrency: {
                          ...(config.multiCurrency || {}),
                          enabled: true,
                          defaultCurrency: e.target.value as any,
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 outline-none"
                  >
                    <option value="FCFA">🇨🇮 FCFA (Franc CFA)</option>
                    <option value="EUR">🇪🇺 EUR (€)</option>
                    <option value="USD">🇺🇸 USD ($)</option>
                    <option value="GHS">🇬🇭 GHS (GH₵)</option>
                    <option value="NGN">🇳🇬 NGN (₦)</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* ONGLET 4 : MARKETPLACE D'EXTENSIONS VITRINE */}
        {/* ========================================================================= */}
        {activeTab === 'apps' && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200">
              <h4 className="text-xs font-black text-indigo-900 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-indigo-600" />
                <span>Marketplace d&apos;Extensions</span>
              </h4>
              <p className="text-[10.5px] text-indigo-700/80 mt-0.5 leading-snug">
                Activez des fonctionnalités gratuites en 1 clic ou débloquez les modules Pro et Add-ons payants pour votre vitrine.
              </p>
            </div>

            {STORE_EXTENSIONS_CATALOG.map((ext) => {
              const currentExt = config.installedExtensions?.[ext.id];
              const isEnabled = Boolean(currentExt?.enabled);
              const isPaidAddon = ext.pricingTier === 'paid_addon';
              const isUnlocked = ext.pricingTier === 'free' || Boolean(currentExt?.unlocked);

              const updateExt = (patch: { enabled?: boolean; unlocked?: boolean; settings?: Record<string, any> }) => {
                onChange({
                  ...config,
                  installedExtensions: {
                    ...(config.installedExtensions || {}),
                    [ext.id]: {
                      enabled: currentExt?.enabled ?? false,
                      unlocked: currentExt?.unlocked ?? false,
                      settings: { ...ext.defaultSettings, ...(currentExt?.settings || {}) },
                      ...patch,
                    },
                  },
                });
              };

              return (
                <div
                  key={ext.id}
                  className={`p-3 rounded-2xl border transition space-y-2.5 ${
                    isEnabled
                      ? 'border-blue-500 bg-blue-50/30 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="text-lg shrink-0">{ext.icon}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-xs text-slate-900">{ext.name}</span>
                          {ext.pricingTier === 'free' && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                              Gratuit
                            </span>
                          )}
                          {ext.pricingTier === 'pro' && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                              Pro
                            </span>
                          )}
                          {isPaidAddon && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                              {(ext.priceFcfa || 5000).toLocaleString('fr-FR')} F
                            </span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-slate-500 leading-snug mt-0.5">
                          {ext.description}
                        </p>
                      </div>
                    </div>

                    {isPaidAddon && !isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          setCheckoutExt(ext);
                        }}
                        className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-extrabold cursor-pointer transition"
                      >
                        Payer & Débloquer
                      </button>
                    ) : (
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={(e) => {
                          playTapBeep();
                          updateExt({ enabled: e.target.checked });
                        }}
                        className="w-4 h-4 rounded text-blue-600 cursor-pointer shrink-0 mt-0.5"
                      />
                    )}
                  </div>

                  {isEnabled && ext.settingFields && ext.settingFields.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                      {ext.settingFields.map((field) => (
                        <div key={field.key}>
                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                            {field.label}
                          </label>
                          <input
                            type={field.type || 'text'}
                            value={currentExt?.settings?.[field.key] ?? ext.defaultSettings[field.key] ?? ''}
                            onChange={(e) =>
                              updateExt({
                                settings: {
                                  ...ext.defaultSettings,
                                  ...(currentExt?.settings || {}),
                                  [field.key]: e.target.value,
                                },
                              })
                            }
                            placeholder={field.placeholder}
                            className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[10.5px] outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Pied de Panneau : Sauvegarde & Publication */}
      <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            playTapBeep();
            onReset();
          }}
          disabled={!hasUnsavedChanges || isPublishing}
          className={`px-3 py-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold transition cursor-pointer ${
            hasUnsavedChanges && !isPublishing
              ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
              : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
          }`}
          title="Réinitialiser"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Annuler</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapBeep();
            onPublish();
          }}
          disabled={isPublishing}
          className={`flex-1 py-3 px-4 rounded-xl text-white font-black text-xs shadow-lg transition flex items-center justify-center gap-2 cursor-pointer ${
            isPublishing
              ? 'bg-blue-400 cursor-wait'
              : 'bg-blue-600 hover:bg-blue-500 active:scale-95 shadow-blue-600/30 ring-1 ring-blue-400'
          }`}
        >
          {isPublishing ? (
            <>
              <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              <span>Publication...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>💾 Publier sur nsore.shop</span>
            </>
          )}
        </button>
      </div>

      {/* 5. Modale Visuelle "+ Ajouter une Section" (8 Modules) */}
      {showAddModal && (
        <div className="fixed inset-0 z-[3000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]">
            <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Bibliothèque des 8 Modules
                </h3>
                <p className="text-xs text-slate-500">
                  Choisissez une section à empiler sur votre vitrine (Architecture Modulaire)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
              {AVAILABLE_MODULES.map((mod) => (
                <div
                  key={mod.type}
                  onClick={() => handleAddSection(mod.type)}
                  className="p-4 rounded-2xl border border-slate-200 hover:border-blue-500 hover:shadow-lg transition-all cursor-pointer bg-white group flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{mod.icon}</span>
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        {mod.badge}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 group-hover:text-blue-600 transition">
                      {mod.title}
                    </h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {mod.desc}
                    </p>
                  </div>

                  <div className="pt-2 flex items-center justify-end">
                    <span className="text-xs font-bold text-blue-600 group-hover:underline flex items-center gap-1">
                      <span>Insérer ce bloc</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modale des 5 Blueprints Complets (Accueil + PDP + Collection + Panier) */}
      {showBlueprintsModal && (
        <div className="fixed inset-0 z-[100001] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <span>⚡ Blueprints Architect OS</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Déploie en 1 clic les 4 modèles (Accueil, Produit, Collection, Panier) + Ambiance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBlueprintsModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 gap-3 flex-1">
              {ARCHITECT_BLUEPRINTS.map((bp) => (
                <div
                  key={bp.id}
                  onClick={() => handleLoadBlueprint(bp)}
                  className="p-4 rounded-2xl border border-slate-200 hover:border-indigo-500 hover:shadow-lg transition-all cursor-pointer bg-white group flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{bp.icon}</span>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {bp.badge}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 group-hover:text-indigo-600 transition">
                      {bp.name}
                    </h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {bp.subtitle}
                    </p>
                  </div>

                  <span className="shrink-0 text-xs font-bold text-indigo-600 group-hover:underline flex items-center gap-1 pt-1">
                    <span>Déployer</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Checkout Fintech Ultime pour débloquer les Extensions Payantes */}
      {checkoutExt && (
        <UltimateCheckout
          isModal={true}
          isOpen={true}
          onClose={() => setCheckoutExt(null)}
          onCancel={() => setCheckoutExt(null)}
          amount={checkoutExt.priceFcfa || 5000}
          currency="FCFA"
          orderDescription={`Déblocage Extension Boutique : ${checkoutExt.name}`}
          product={{
            id: `addon_${checkoutExt.id}`,
            name: `Extension ${checkoutExt.name}`,
            price: checkoutExt.priceFcfa || 5000,
          }}
          storeName="Nanasore App Store"
          onSuccess={() => {
            playValidationBeep();
            const prevExt = config.installedExtensions?.[checkoutExt.id];
            onChange({
              ...config,
              installedExtensions: {
                ...(config.installedExtensions || {}),
                [checkoutExt.id]: {
                  enabled: true,
                  unlocked: true,
                  settings: { ...checkoutExt.defaultSettings, ...(prevExt?.settings || {}) },
                },
              },
            });
            setCheckoutExt(null);
          }}
        />
      )}
    </aside>
  );
};

export default CustomThemeBuilderSidebar;

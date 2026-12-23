import React, { useState, useRef, useEffect } from 'react';
import {
  Monitor,
  Smartphone,
  SlidersHorizontal,
  Palette,
  Plus,
  Copy,
  Check,
  ExternalLink,
  ArrowLeft,
  Globe,
  Package,
  Undo2,
  Redo2,
  Settings,
  CreditCard,
  LayoutGrid,
  Bookmark,
  Store,
  ChevronDown,
  X,
} from 'lucide-react';
import { buildPublicShopUrl } from '../../../../config/domains';
import { getThemeRoutePrefix } from '../../../../utils/themeRoutePrefix';
import { getThemeDefinition } from '../../../../themes/themeRegistry';
import { playTapBeep } from '../../../../utils/audio';
import { NanasorePasserelleIcon } from '../../../../components/common/NanasoreLogo';

export interface VendorCommandBarProps {
  storeSlug: string;
  storeName?: string;
  activeThemeId: string;
  viewportMode: 'desktop' | 'mobile';
  onViewportChange: (mode: 'desktop' | 'mobile') => void;
  isCustomizerOpen: boolean;
  onToggleCustomizer: () => void;
  onOpenThemes: () => void;
  onOpenMarketplace?: () => void;
  onOpenAddProduct: () => void;
  onOpenQuickCatalog?: () => void;
  productCount?: number;
  onOpenKyc?: () => void;
  kycStatus?: string;
  onBack?: () => void;
  onToast?: (message: string) => void;
  hasUnsavedChanges?: boolean;
  autoSaveStatus?: {
    lastSavedTime?: string;
    isSaving?: boolean;
  };
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onOpenPresets?: () => void;
  savedPresetsCount?: number;
  onOpenSiteSettings?: () => void;
  subscriptionStatus?: 'trial' | 'active' | 'expired';
  trialDaysLeft?: number;
  onOpenSubscription?: () => void;
}

export const VendorCommandBar: React.FC<VendorCommandBarProps> = ({
  storeSlug,
  storeName,
  activeThemeId,
  viewportMode,
  onViewportChange,
  isCustomizerOpen,
  onToggleCustomizer,
  onOpenThemes,
  onOpenMarketplace,
  onOpenAddProduct,
  onOpenQuickCatalog,
  productCount,
  onBack,
  onToast,
  hasUnsavedChanges = false,
  autoSaveStatus,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onOpenPresets,
  savedPresetsCount,
  onOpenSiteSettings,
  subscriptionStatus = 'trial',
  trialDaysLeft = 0,
  onOpenSubscription,
}) => {
  const [copied, setCopied] = useState(false);
  const [showLocalToast, setShowLocalToast] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);

  const cleanStoreSlug = (storeSlug || 'boutique').trim().replace(/^store-/, '');
  const themePrefix = getThemeRoutePrefix(activeThemeId);
  const publicShopUrl = buildPublicShopUrl(cleanStoreSlug, { themeId: activeThemeId });
  const livePreviewShopUrl = buildPublicShopUrl(cleanStoreSlug, {
    themeId: activeThemeId,
    relativeOrigin: true,
  });
  const activeThemeDef = getThemeDefinition(activeThemeId);
  const rawThemeName = activeThemeDef?.name || 'Standard Élite';
  const themeDisplayName = rawThemeName.includes('(') ? rawThemeName.split('(')[0].trim() : rawThemeName;
  const storeDisplayName = storeName || cleanStoreSlug || 'Ma Boutique';

  useEffect(() => {
    if (!isToolsOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(event.target as Node)) {
        setIsToolsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsToolsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isToolsOpen]);

  const handleCopyUrl = async () => {
    playTapBeep();
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(publicShopUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = publicShopUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setShowLocalToast(true);
      if (onToast) {
        onToast('✅ Lien nsore.shop copié !');
      }
      setTimeout(() => {
        setCopied(false);
        setShowLocalToast(false);
      }, 2500);
    } catch (err) {
      console.warn('[VendorCommandBar] Copy failed:', err);
    }
  };

  const runAndClose = (fn?: () => void) => {
    playTapBeep();
    setIsToolsOpen(false);
    if (fn) fn();
  };

  const autoSaveTitle = autoSaveStatus?.isSaving
    ? 'Sauvegarde du brouillon en cours…'
    : autoSaveStatus?.lastSavedTime
      ? `Brouillon sauvegardé à ${autoSaveStatus.lastSavedTime}`
      : 'Sauvegarde automatique active';

  return (
    <header className="sticky top-0 z-[1000] bg-slate-950/95 backdrop-blur-xl text-white border-b border-slate-800/80 shadow-xl transition-all">
      {/* Ligne principale unique (Hauteur 56px, aucun débordement ni bouton caché) */}
      <div className="h-14 px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-3">
        {/* Zone Gauche : Retour + Identité + Viewport + Undo/Redo */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          {onBack && (
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                onBack();
              }}
              className="flex items-center gap-1.5 text-slate-300 hover:text-white px-2 py-1.5 rounded-lg hover:bg-slate-800/80 transition-colors text-xs font-medium cursor-pointer shrink-0"
              title="Retour au Dashboard général"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden lg:inline">Dashboard</span>
            </button>
          )}

          <NanasorePasserelleIcon pixelSize={26} className="shrink-0" />

          <span
            className="font-semibold text-sm text-white truncate max-w-[120px] sm:max-w-[180px] lg:max-w-[240px]"
            title={`${storeDisplayName} — ${themeDisplayName}`}
          >
            {storeDisplayName}
          </span>

          {/* Pastille discrète de sauvegarde automatique (détail au survol) */}
          <span
            className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-medium bg-slate-900 border border-slate-800 text-slate-300 shrink-0"
            title={autoSaveTitle}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                autoSaveStatus?.isSaving
                  ? 'bg-blue-400 animate-ping'
                  : hasUnsavedChanges
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
            />
            <span className="hidden xl:inline">
              {autoSaveStatus?.isSaving ? 'Sauvegarde…' : hasUnsavedChanges ? 'Non publié' : 'Sauvegardé'}
            </span>
          </span>

          {/* Switcher Desktop / Mobile */}
          <div className="bg-slate-900 p-0.5 rounded-lg border border-slate-800 flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                onViewportChange('desktop');
              }}
              className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-all cursor-pointer ${
                viewportMode === 'desktop'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Vue Bureau (100% de largeur)"
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                onViewportChange('mobile');
              }}
              className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 transition-all cursor-pointer ${
                viewportMode === 'mobile'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Vue Mobile (iPhone 412px)"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Undo / Redo */}
          {(onUndo || onRedo) && (
            <div className="hidden sm:flex items-center gap-0.5 bg-slate-900 p-0.5 rounded-lg border border-slate-800 shrink-0">
              <button
                type="button"
                disabled={!canUndo}
                onClick={() => {
                  playTapBeep();
                  if (onUndo) onUndo();
                }}
                className={`p-1.5 rounded-md transition cursor-pointer ${
                  canUndo
                    ? 'text-slate-200 hover:text-white hover:bg-slate-800 active:scale-90'
                    : 'text-slate-600 cursor-not-allowed opacity-40'
                }`}
                title="Annuler (Undo)"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={() => {
                  playTapBeep();
                  if (onRedo) onRedo();
                }}
                className={`p-1.5 rounded-md transition cursor-pointer ${
                  canRedo
                    ? 'text-slate-200 hover:text-white hover:bg-slate-800 active:scale-90'
                    : 'text-slate-600 cursor-not-allowed opacity-40'
                }`}
                title="Rétablir (Redo)"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Zone Droite : Actions principales alignées + Mini Overlay Outils */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
          {/* Action principale 1 : Personnaliser */}
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onToggleCustomizer();
            }}
            className={`px-2.5 sm:px-3.5 py-2 rounded-lg font-medium text-xs sm:text-sm transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              isCustomizerOpen
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30 ring-1 ring-blue-400/50'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700'
            }`}
            title="Ouvrir / fermer le panneau de personnalisation en direct"
          >
            <SlidersHorizontal className={`w-4 h-4 shrink-0 ${isCustomizerOpen ? 'text-white' : 'text-blue-400'}`} />
            <span className="hidden md:inline">Personnaliser</span>
            {hasUnsavedChanges && (
              <span
                className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0"
                title="Modifications non publiées"
              />
            )}
          </button>

          {/* Action principale 2 : Nouveau Produit */}
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onOpenAddProduct();
            }}
            className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm shadow-md shadow-blue-600/25 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
            title="Créer un nouveau produit ou tunnel de vente"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Produit</span>
          </button>

          {/* Mini Overlay / Popup « Outils » regroupant tous les boutons secondaires */}
          <div ref={toolsRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsToolsOpen((prev) => !prev);
              }}
              aria-expanded={isToolsOpen}
              aria-haspopup="menu"
              className={`px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium border flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                isToolsOpen
                  ? 'bg-slate-800 text-white border-blue-500/60 ring-1 ring-blue-500/30'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
              }`}
              title="Tous les outils du Studio (Thèmes, Produits, Paramètres, Marketplace, Abonnement)"
            >
              <LayoutGrid className="w-4 h-4 text-blue-400 shrink-0" />
              <span className="hidden sm:inline">Outils</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isToolsOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {isToolsOpen && (
              <div
                role="menu"
                className="fixed sm:absolute right-3 sm:right-0 top-[62px] sm:top-full sm:mt-2 w-[calc(100vw-24px)] sm:w-80 bg-slate-900/98 backdrop-blur-xl border border-slate-700/90 rounded-2xl shadow-2xl p-3 z-[1200] text-white"
              >
                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">Outils du Studio</div>
                    <div className="text-[11px] text-slate-400 truncate">🎨 {themeDisplayName}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsToolsOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                    aria-label="Fermer le menu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => runAndClose(onOpenThemes)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-slate-800 transition-colors text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium text-slate-100">
                      <Palette className="w-4 h-4 text-blue-400 shrink-0" />
                      Changer de thème
                    </span>
                    <span className="text-[11px] text-slate-400">Design</span>
                  </button>

                  {onOpenPresets && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenPresets)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-slate-800 transition-colors text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium text-slate-100">
                        <Bookmark className="w-4 h-4 text-sky-400 shrink-0" />
                        Mes Thèmes sauvegardés
                      </span>
                      {savedPresetsCount !== undefined && savedPresetsCount > 0 && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300">
                          {savedPresetsCount}
                        </span>
                      )}
                    </button>
                  )}

                  {onOpenQuickCatalog && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenQuickCatalog)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-slate-800 transition-colors text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium text-slate-100">
                        <Package className="w-4 h-4 text-indigo-400 shrink-0" />
                        Mes Produits
                      </span>
                      {productCount !== undefined && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                          {productCount}
                        </span>
                      )}
                    </button>
                  )}

                  {onOpenMarketplace && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenMarketplace)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-amber-500/10 transition-colors text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium text-amber-200">
                        <Store className="w-4 h-4 text-amber-400 shrink-0" />
                        Marketplace &amp; Apps
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                        Store
                      </span>
                    </button>
                  )}

                  {onOpenSiteSettings && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenSiteSettings)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-slate-800 transition-colors text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium text-emerald-200">
                        <Settings className="w-4 h-4 text-emerald-400 shrink-0" />
                        Paramètres du site
                      </span>
                      <span className="text-[11px] text-slate-400">SEO, Légal</span>
                    </button>
                  )}

                  {onOpenSubscription && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => runAndClose(onOpenSubscription)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl hover:bg-slate-800 transition-colors text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium text-slate-100">
                        <CreditCard className="w-4 h-4 text-blue-400 shrink-0" />
                        {subscriptionStatus === 'expired'
                          ? 'Renouveler'
                          : subscriptionStatus === 'active'
                            ? 'Abonnement'
                            : "S'abonner"}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          subscriptionStatus === 'expired'
                            ? 'bg-rose-500/20 text-rose-300'
                            : subscriptionStatus === 'active'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {subscriptionStatus === 'trial'
                          ? `Essai ${trialDaysLeft}j`
                          : subscriptionStatus === 'active'
                            ? 'Actif'
                            : 'Expiré'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Lien public & copie rapide */}
                <div className="mt-2.5 pt-2.5 border-t border-slate-800">
                  <div className="flex items-center justify-between gap-2 bg-slate-950/90 border border-slate-800 rounded-xl px-2.5 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="text-[11px] font-mono text-slate-300 truncate">
                        nsore.shop/{themePrefix}/{cleanStoreSlug}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-white flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copied ? 'Copié' : 'Copier'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Copie rapide URL */}
          <button
            type="button"
            onClick={handleCopyUrl}
            className="hidden sm:inline-flex bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 p-2 rounded-lg cursor-pointer transition-colors shrink-0"
            title={`Copier le lien nsore.shop/${themePrefix}/${cleanStoreSlug}`}
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          </button>

          {/* Voir en direct */}
          <a
            href={livePreviewShopUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playTapBeep()}
            className="bg-slate-900 hover:bg-slate-800 text-slate-100 hover:text-white border border-slate-700 px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
            title="Ouvrir la vitrine en direct"
          >
            <ExternalLink className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="hidden lg:inline">Voir</span>
          </a>

          {showLocalToast && (
            <div className="absolute top-full right-0 mt-2 bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-xl flex items-center gap-1.5 pointer-events-none z-[1300] whitespace-nowrap">
              <Check className="w-3.5 h-3.5" />
              <span>Lien nsore.shop copié !</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default VendorCommandBar;

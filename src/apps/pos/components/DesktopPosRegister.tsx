import React, { useState, useMemo, useCallback } from 'react';
import {
  CartItem,
  InventoryProduct,
  DebtCustomer,
  StoreUser,
  SellerUser,
  CasierSession
} from '../../../types';
import { formatCFA, playTapBeep, playValidationBeep, playCancelSound } from '../../../utils/audio';
import { PosSearchBar } from './PosSearchBar';
import { FastSaleGrid } from './FastSaleGrid';
import { QuickCustomerDebtRow } from '../../../modules/debts/components/QuickCustomerDebtRow';
import { FAST_SALE_PRODUCTS } from '../../../data/initialData';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Banknote,
  UserCheck,
  Printer,
  Bot,
  Package,
  Zap,
  ArrowRight,
  Receipt,
  FileDown,
  ZoomIn,
  Lock,
  Video,
  Image as ImageIcon,
  BookOpen
} from 'lucide-react';
import { ImageLightboxModal } from '../../../components/ImageLightboxModal';
import { SyscohadaAccountingModal } from './SyscohadaAccountingModal';
import { PosColorTheme } from '../theme';

interface DesktopPosRegisterProps {
  cart: CartItem[];
  total: number;
  itemCount: number;
  inventory: InventoryProduct[];
  customers: DebtCustomer[];
  activeSeller?: SellerUser | null;
  currentUser?: StoreUser | null;
  isCashierMode?: boolean;
  onUpdateQuantity: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onCancelCart: () => void;
  onSelectProduct: (product: InventoryProduct) => void;
  onSelectPresetAmount: (amount: number) => void;
  onQuickAssignDebt: (customer: DebtCustomer) => void;
  onOpenCashPayment: () => void;
  onQuickCashCheckout: () => void;
  onOpenCreditModal: () => void;
  onOpenDebtBook: () => void;
  onOpenSelfieScanner: () => void;
  isSelfieScannerOpen: boolean;
  onOpenAiAdvisor: () => void;
  onOpenPrintReceipt?: () => void;
  onDownloadPdfReceipt?: () => void;
  onOpenSellerSwitch?: () => void;
  onAddVoiceItems?: () => void;
  onAddRecognizedItems?: (items: CartItem[]) => void;
  casierSession?: CasierSession;
  onOpenMarketingAi?: (product?: any) => void;
  posColorTheme?: PosColorTheme;
}

export const DesktopPosRegister: React.FC<DesktopPosRegisterProps> = ({
  cart,
  total,
  itemCount,
  inventory,
  customers,
  activeSeller,
  currentUser,
  isCashierMode,
  casierSession,
  onOpenMarketingAi,
  onUpdateQuantity,
  onRemoveItem,
  onCancelCart,
  onSelectProduct,
  onSelectPresetAmount,
  onQuickAssignDebt,
  onOpenCashPayment,
  onQuickCashCheckout,
  onOpenCreditModal,
  onOpenSelfieScanner,
  isSelfieScannerOpen,
  onOpenAiAdvisor,
  onOpenPrintReceipt,
  onDownloadPdfReceipt,
  onOpenSellerSwitch,
  posColorTheme = 'royal-white',
}) => {
  const isRoyal = posColorTheme === 'royal-white';
  const [selectedCategory, setSelectedCategory] = useState<string>('TOUS');
  const [lightboxImage, setLightboxImage] = useState<{ url: string; alt?: string; title?: string } | null>(null);
  const [isSyscohadaOpen, setIsSyscohadaOpen] = useState<boolean>(false);

  // Liste des produits disponibles (inventaire ou fallback vente rapide)
  const productCatalog: InventoryProduct[] = useMemo(() => {
    if (inventory && inventory.length > 0) {
      return inventory;
    }
    return (FAST_SALE_PRODUCTS || []).map((f: any) => ({
      id: f.id,
      storeId: '',
      name: f.name,
      category: f.category || 'Général',
      sellingPrice: f.price,
      costPrice: Math.round(f.price * 0.75),
      stock: 999,
      unit: f.unit || 'pièce',
      photoUrl: f.photoUrl || f.imageUrl || '',
      imageUrl: f.photoUrl || f.imageUrl || '',
      keywords: [f.name.toLowerCase()],
    }));
  }, [inventory]);

  // Liste des catégories uniques
  const categories = useMemo(() => {
    const cats = new Set<string>();
    productCatalog.forEach((p) => {
      if (p.category && p.category.trim()) {
        cats.add(p.category.trim());
      }
    });
    return Array.from(cats);
  }, [productCatalog]);

  // Filtrage du catalogue par catégorie
  const filteredProducts = useMemo(() => {
    return productCatalog.filter((prod) => {
      const matchCat =
        selectedCategory === 'TOUS' ||
        (prod.category && prod.category.toLowerCase() === selectedCategory.toLowerCase());
      return matchCat;
    });
  }, [productCatalog, selectedCategory]);

  const handleCardProductAdd = (prod: InventoryProduct) => {
    playValidationBeep();
    onSelectProduct(prod);
  };

  return (
    <div
      className={`w-full h-full flex flex-row overflow-hidden select-none transition-colors ${
        isRoyal
          ? 'bg-[#F8F9FA] text-[#17347A]'
          : 'bg-[#09142C] text-[#F0F7FF]'
      }`}
    >
      {/* ========================================================= */}
      {/* VOLET GAUCHE : CATALOGUE & RECHERCHE (65% DE LA SURFACE) */}
      {/* ========================================================= */}
      <div
        className={`flex-1 min-w-0 flex flex-col h-full overflow-hidden border-r transition-colors ${
          isRoyal
            ? 'bg-[#F8F9FA] border-[#E2E8F0]'
            : 'bg-[#10244C] border-blue-500/30'
        }`}
      >
        {/* 1. Barre supérieure de recherche & scanner USB */}
        <div
          className={`shrink-0 border-b p-2 sm:p-3 space-y-2 transition-colors ${
            isRoyal
              ? 'bg-[#FFFFFF] border-[#E2E8F0]'
              : 'bg-[#0D1B38] border-blue-500/30'
          }`}
        >
          <PosSearchBar
            inventory={inventory}
            onSelectProduct={onSelectProduct}
            onOpenSelfieScanner={onOpenSelfieScanner}
            isSelfieScannerOpen={isSelfieScannerOpen}
            posColorTheme={posColorTheme}
          />

          {/* Raccourcis clients réguliers (Crédit express) */}
          <div className={`pt-1 border-t ${isRoyal ? 'border-blue-100' : 'border-blue-500/25'}`}>
            <QuickCustomerDebtRow
              customers={customers}
              cartTotal={total}
              cartItemCount={itemCount}
              onQuickAssignDebt={onQuickAssignDebt}
              posColorTheme={posColorTheme}
            />
          </div>

          {/* Raccourcis montants directs / coupures */}
          <div>
            <FastSaleGrid onSelectPresetAmount={onSelectPresetAmount} posColorTheme={posColorTheme} />
          </div>

          {/* Filtres de catégories horizontaux défilants */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pt-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('TOUS')}
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === 'TOUS'
                  ? 'bg-[#1D4ED8] text-white shadow-md shadow-blue-600/25'
                  : isRoyal
                  ? 'bg-[#F8F9FA] hover:bg-blue-100 text-[#1D4ED8] border border-[#E2E8F0]'
                  : 'bg-[#112347] hover:bg-[#172E5C] text-blue-100 border border-blue-400/40'
              }`}
            >
              Tous ({productCatalog.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory.toLowerCase() === cat.toLowerCase()
                    ? 'bg-[#1D4ED8] text-white shadow-md shadow-blue-600/25'
                    : isRoyal
                    ? 'bg-[#F8F9FA] hover:bg-blue-100 text-[#1D4ED8] border border-[#E2E8F0]'
                    : 'bg-[#112347] hover:bg-[#172E5C] text-blue-100 border border-blue-400/40'
                }`}
              >
                {cat}
              </button>
            ))}

            {casierSession && (
              <span 
                className={`ml-auto px-2.5 py-0.5 rounded-full border text-[10px] font-mono font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow-xs ${
                  isRoyal
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-emerald-900/60 border-emerald-400/40 text-emerald-200'
                }`}
                title={`Session active : ${casierSession.sessionId} • ${casierSession.deviceName || 'Terminal'}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{casierSession.casierNumber}</span>
              </span>
            )}
          </div>
        </div>

        {/* 2. Grille de produits scrollable indépendamment (65%) */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 custom-scrollbar" style={{ overscrollBehaviorY: 'contain' }}>
          {filteredProducts.length === 0 ? (
            <div className={`h-64 flex flex-col items-center justify-center text-center ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200/80'}`}>
              <Package className={`w-10 h-10 mb-2 ${isRoyal ? 'text-blue-400' : 'text-blue-300/60'}`} />
              <p className={`font-semibold text-sm ${isRoyal ? 'text-[#17347A]' : 'text-blue-100'}`}>Aucun produit ne correspond à ce filtre</p>
              <button
                type="button"
                onClick={() => setSelectedCategory('TOUS')}
                className={`mt-3 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  isRoyal
                    ? 'bg-white hover:bg-blue-50 text-[#1D4ED8] border-blue-300'
                    : 'bg-[#112347] hover:bg-[#172E5C] text-blue-100 border-blue-400/40'
                }`}
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {filteredProducts.map((prod) => {
                const isOutOfStock = typeof prod.stock === 'number' && prod.stock <= 0;
                const isLowStock = typeof prod.stock === 'number' && prod.stock > 0 && prod.stock <= 5;

                return (
                  <div
                    key={prod.id}
                    id={`pos-card-${prod.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleCardProductAdd(prod)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        handleCardProductAdd(prod);
                      }
                    }}
                    className={`border rounded-2xl p-2.5 flex flex-col justify-between transition-all active:scale-[0.97] cursor-pointer shadow-xs group select-none relative ${
                      isRoyal
                        ? 'bg-white hover:bg-[#FFFFFF]'
                        : 'bg-[#112347] hover:bg-[#172E5C]'
                    } ${
                      isOutOfStock
                        ? 'border-rose-300 opacity-75'
                        : isLowStock
                        ? 'border-amber-300 hover:border-amber-400'
                        : isRoyal
                        ? 'border-[#E2E8F0] hover:border-[#2563EB] hover:shadow-blue-500/15'
                        : 'border-blue-400/35 hover:border-blue-300 hover:shadow-blue-500/20'
                    }`}
                    style={{ touchAction: 'manipulation' }}
                    title={`Ajouter 1 ${prod.name} (${formatCFA(prod.sellingPrice)})`}
                  >
                    {/* Vignette ou Photo */}
                    <div
                      className={`w-full h-24 sm:h-28 rounded-xl object-cover flex items-center justify-center overflow-hidden border relative mb-2 transition-colors ${
                        isRoyal
                          ? 'bg-[#F8F9FA] border-blue-100 group-hover:border-blue-300'
                          : 'bg-[#0D1B38] border-blue-400/30 group-hover:border-blue-300/60'
                      }`}
                    >
                      {(() => {
                        const productImg = prod.photoUrl || (prod as any).imageUrl || (prod as any).image;
                        return productImg ? (
                          <>
                            <img
                              src={productImg}
                              alt={prod.name}
                              loading="lazy"
                              crossOrigin="anonymous"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                                const fallbackEl = e.currentTarget.parentElement?.querySelector('.pos-img-fallback');
                                if (fallbackEl) (fallbackEl as HTMLElement).style.display = 'flex';
                              }}
                            />
                            <div className="pos-img-fallback hidden text-2xl font-black text-blue-600/80 dark:text-blue-400/80">
                              {(prod?.name || '?').charAt(0).toUpperCase()}
                            </div>
                            {/* Bouton Loupe / Agrandisseur interactif */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                playTapBeep();
                                setLightboxImage({
                                  url: productImg,
                                  alt: prod.name,
                                  title: `${prod.name} • ${formatCFA(prod.sellingPrice)}`,
                                });
                              }}
                              className={`absolute bottom-1.5 left-1.5 p-1 rounded-lg border backdrop-blur-xs transition-all shadow-xs z-10 cursor-pointer active:scale-90 ${
                                isRoyal
                                  ? 'bg-white/95 hover:bg-[#1D4ED8] text-[#1D4ED8] hover:text-white border-[#E2E8F0]'
                                  : 'bg-[#0D1B38]/90 hover:bg-[#2563EB] text-blue-100 hover:text-white border-blue-400/40'
                              }`}
                              title="Agrandir et inspecter l'image"
                              aria-label="Inspecter l'image"
                            >
                              <ZoomIn className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <div className={`text-2xl font-black ${isRoyal ? 'text-[#1D4ED8]/80' : 'text-blue-300/80'}`}>
                            {(prod?.name || '?').charAt(0).toUpperCase()}
                          </div>
                        );
                      })()}

                      {/* Bouton Créer Image/Vidéo Pub Studio IA Interne */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          playTapBeep();
                          const productPayload = {
                            name: prod.name,
                            features: `Prix: ${formatCFA(prod.sellingPrice || 0)}${prod.category ? ` • Catégorie: ${prod.category}` : ''} • Publicité commerciale qualité studio 4K`,
                            price: prod.sellingPrice,
                            initialMode: 'image' as const
                          };
                          if (onOpenMarketingAi) {
                            onOpenMarketingAi(productPayload);
                          } else if (typeof window !== 'undefined') {
                            window.dispatchEvent(new CustomEvent('nana_open_marketing_ai', { detail: productPayload }));
                          }
                        }}
                        className={`absolute bottom-1.5 ${prod.photoUrl ? 'left-8' : 'left-1.5'} p-1 rounded-lg border backdrop-blur-xs transition-all shadow-xs z-10 cursor-pointer active:scale-90 flex items-center gap-0.5 ${
                          isRoyal
                            ? 'bg-white/95 hover:bg-violet-600 text-violet-700 hover:text-white border-violet-200'
                            : 'bg-[#0D1B38]/90 hover:bg-violet-600 text-violet-200 hover:text-white border-blue-400/40'
                        }`}
                        title={`Créer une Image ou Vidéo Pub IA pour ${prod.name} dans le Studio IA interne`}
                        aria-label="Créer Image/Vidéo Pub Studio IA"
                      >
                        <ImageIcon className="w-3 h-3 text-fuchsia-500" />
                        <Video className="w-3 h-3" />
                      </button>

                      {/* Badge de Stock */}
                      <span
                        className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold border ${
                          isOutOfStock
                            ? isRoyal
                              ? 'bg-rose-100 text-rose-700 border-rose-300'
                              : 'bg-rose-900/90 text-rose-200 border-rose-400/50'
                            : isLowStock
                            ? isRoyal
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : 'bg-amber-900/90 text-amber-200 border-amber-400/50'
                            : isRoyal
                            ? 'bg-white text-emerald-700 border-emerald-300 shadow-xs'
                            : 'bg-[#10244C]/90 text-emerald-300 border-emerald-400/40 shadow-xs'
                        }`}
                      >
                        {isOutOfStock ? 'Épuisé' : isLowStock ? `Bas (${prod.stock})` : `${prod.stock} dispo`}
                      </span>
                    </div>

                    {/* Titre & Prix */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <h4
                          className={`font-bold text-xs sm:text-sm line-clamp-2 leading-tight transition-colors ${
                            isRoyal
                              ? 'text-[#17347A] group-hover:text-[#1D4ED8]'
                              : 'text-white group-hover:text-blue-200'
                          }`}
                        >
                          {prod.name}
                        </h4>
                        {prod.category && (
                          <span className={`text-[10px] truncate block mt-0.5 ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200/80'}`}>
                            {prod.category}
                          </span>
                        )}
                      </div>

                      <div className={`flex items-center justify-between mt-2 pt-1 border-t ${isRoyal ? 'border-blue-100' : 'border-blue-400/25'}`}>
                        <span className={`text-sm sm:text-base font-black font-mono tracking-tight ${isRoyal ? 'text-[#1D4ED8]' : 'text-amber-300'}`}>
                          {formatCFA(prod.sellingPrice)}
                        </span>
                        <div
                          className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                            isRoyal
                              ? 'bg-blue-100 group-hover:bg-[#1D4ED8] text-[#1D4ED8] group-hover:text-white'
                              : 'bg-[#2563EB]/40 group-hover:bg-[#2563EB] text-blue-100 group-hover:text-white'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. Bandeau Conseils & Alertes proactif en pied du catalogue */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            playTapBeep();
            onOpenAiAdvisor();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              playTapBeep();
              onOpenAiAdvisor();
            }
          }}
          className={`shrink-0 border-t px-3 py-1.5 flex items-center justify-between text-xs cursor-pointer transition-colors ${
            isRoyal
              ? 'bg-[#FFFFFF] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#0D1B38]'
              : 'bg-gradient-to-r from-[#0D1B38] via-[#112347] to-[#0D1B38] hover:from-[#112347] hover:to-[#172E5C] border-blue-400/35 text-blue-100'
          }`}
          title="Ouvrir les conseils et alertes de stock"
        >
          <div className="flex items-center gap-2 truncate">
            <Bot className={`w-4 h-4 shrink-0 ${isRoyal ? 'text-[#1D4ED8]' : 'text-amber-300'}`} />
            <span className={`font-extrabold shrink-0 ${isRoyal ? 'text-[#1D4ED8]' : 'text-amber-300'}`}>Conseils & Alertes :</span>
            <span className={`truncate text-[11px] ${isRoyal ? 'text-[#475569]' : 'text-blue-100'}`}>
              Conseils proactifs, gestion des ruptures et prédictions de vente en temps réel.
            </span>
          </div>
          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-lg border flex items-center gap-1 shrink-0 ${
            isRoyal
              ? 'text-white bg-[#1D4ED8] border-[#1D4ED8]'
              : 'text-blue-100 bg-[#1D4ED8]/70 border-blue-300/40'
          }`}>
            Conseils &gt;
          </span>
        </div>
      </div>

      {/* ========================================================= */}
      {/* VOLET DROIT : TICKET DE CAISSE STICKY & ENCAISSEMENT (35%) */}
      {/* ========================================================= */}
      <div
        className={`w-[360px] lg:w-[420px] xl:w-[460px] shrink-0 flex flex-col h-full border-l shadow-xl transition-colors ${
          isRoyal
            ? 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0D1B38]'
            : 'bg-[#0D1B38] border-blue-500/35 text-[#F0F7FF]'
        }`}
      >
        {/* 1. Header du Ticket */}
        <div
          className={`p-3 border-b flex items-center justify-between gap-2 transition-colors ${
            isRoyal
              ? 'bg-[#FFFFFF] border-[#E2E8F0] text-[#0D1B38]'
              : 'bg-[#09142C] border-blue-500/35 text-white'
          }`}
        >
          <div
            onClick={() => {
              if (onOpenSellerSwitch) {
                playTapBeep();
                onOpenSellerSwitch();
              }
            }}
            className={`flex items-center gap-2 min-w-0 ${
              onOpenSellerSwitch ? 'cursor-pointer hover:opacity-85 transition-opacity' : ''
            }`}
            title="Cliquer pour changer de caissier ou déverrouiller par code PIN"
          >
            <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
              isRoyal
                ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                : 'bg-[#112347] border-[#1E3A6E] text-blue-400'
            }`}>
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className={`text-sm font-black truncate flex items-center gap-1.5 ${isRoyal ? 'text-[#0F172A]' : 'text-white'}`}>
                <span>Ticket de Caisse</span>
                {itemCount > 0 && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
                    isRoyal ? 'bg-[#1D4ED8] text-white' : 'bg-[#2563EB] text-white'
                  }`}>
                    {itemCount}
                  </span>
                )}
              </h3>
              <div className={`text-[10px] truncate flex items-center gap-1 ${isRoyal ? 'text-[#475569]' : 'text-slate-400'}`}>
                <span>{activeSeller ? `Caissier : ${activeSeller.name}` : currentUser?.storeName || 'Caisse Principale'}</span>
                {onOpenSellerSwitch && <span className={`text-[9px] font-bold underline ${isRoyal ? 'text-[#1D4ED8]' : 'text-amber-400'}`}>PIN</span>}
              </div>
            </div>
          </div>

          {/* Bouton Vider Panier */}
          {cart.length > 0 && (
            <button
              id="btn-desktop-clear-cart"
              type="button"
              onClick={() => {
                playCancelSound();
                onCancelCart();
              }}
              className={`px-2 py-1 rounded-lg border text-xs font-semibold flex items-center gap-1 active:scale-95 transition-all cursor-pointer ${
                isRoyal
                  ? 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border-rose-200'
                  : 'bg-[#112347] hover:bg-rose-600 text-rose-300 hover:text-white border-[#1E3A6E]'
              }`}
              title="Vider tous les articles du ticket"
            >
              <Trash2 className="w-3 h-3" />
              <span>Vider</span>
              {(isCashierMode || activeSeller?.role === 'CAISSIER') && (
                <Lock className="w-2.5 h-2.5 text-amber-500 shrink-0" />
              )}
            </button>
          )}
        </div>

        {/* 2. Liste Déroulante des Articles du Ticket */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar" style={{ overscrollBehaviorY: 'contain' }}>
          {cart.length === 0 ? (
            <div className={`h-full flex flex-col items-center justify-center text-center py-8 ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200/80'}`}>
              <div
                className={`w-14 h-14 rounded-2xl border flex items-center justify-center mb-3 ${
                  isRoyal
                    ? 'bg-[#F8F9FA] border-[#E2E8F0] text-[#2563EB]'
                    : 'bg-[#112347] border-blue-400/35 text-blue-300'
                }`}
              >
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className={`font-bold text-sm ${isRoyal ? 'text-[#1D4ED8]' : 'text-white'}`}>Ticket en attente</p>
              <p className={`text-xs max-w-[240px] mt-1 ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200/75'}`}>
                Scannez un code-barres avec la douchette ou cliquez sur un article dans le catalogue à gauche.
              </p>
            </div>
          ) : (
            cart.map((item) => {
              const lineTotal = item.price * item.quantity;
              return (
                <div
                  key={item.id}
                  className={`relative z-10 overflow-visible flex items-center justify-between rounded-xl p-2.5 border shadow-xs transition-all gap-2 ${
                    isRoyal
                      ? 'bg-[#FFFFFF] hover:bg-[#F8F9FA] border-[#E2E8F0]'
                      : 'bg-[#112347] hover:bg-[#172E5C] border-blue-400/35'
                  }`}
                >
                  {/* Photo & Nom */}
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-lg border shrink-0 overflow-hidden flex items-center justify-center ${
                        isRoyal
                          ? 'bg-[#FFFFFF] border-[#E2E8F0]'
                          : 'bg-[#10244C] border-blue-400/35'
                      }`}
                    >
                      {(() => {
                        const itemImg = item.photoUrl || (item as any).imageUrl || (item as any).image;
                        return itemImg ? (
                          <img src={itemImg} alt={item.name} className="w-full h-full object-cover" crossOrigin="anonymous" />
                        ) : (
                          <span className={`text-xs font-black ${isRoyal ? 'text-[#1D4ED8]' : 'text-blue-200'}`}>
                            {(item?.name || '?').charAt(0).toUpperCase()}
                          </span>
                        );
                      })()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={`font-bold text-xs truncate ${isRoyal ? 'text-[#17347A]' : 'text-white'}`}>{item.name}</div>
                      <div className={`text-[11px] font-mono ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200/80'}`}>
                        {formatCFA(item.price)}
                        <span className="opacity-70">/u</span>
                      </div>
                    </div>
                  </div>

                  {/* Boutons Tactiles Quantité (44x44px conformité tactile foregrounded) */}
                  <div className="flex items-center gap-2 shrink-0 relative z-20 overflow-visible">
                    <div
                      className={`flex items-center rounded-xl border-2 p-0.5 shadow-xs relative z-20 overflow-visible ${
                        isRoyal
                          ? 'bg-white border-blue-300'
                          : 'bg-[#10244C] border-blue-400/45'
                      }`}
                    >
                      {/* Bouton [-] */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playTapBeep();
                          if (item.quantity <= 1) {
                            onRemoveItem(item.id);
                          } else {
                            onUpdateQuantity(item.id, -1);
                          }
                        }}
                        className={`min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] flex items-center justify-center rounded-lg active:scale-90 transition-all cursor-pointer select-none relative z-30 ${
                          item.quantity <= 1
                            ? 'bg-rose-100 hover:bg-rose-200 text-rose-700 border border-rose-300 shadow-xs'
                            : isRoyal
                            ? 'bg-[#F8F9FA] hover:bg-blue-100 text-[#1D4ED8] border border-[#E2E8F0]'
                            : 'bg-[#112347] hover:bg-[#172E5C] text-white border border-blue-400/40'
                        }`}
                        style={{ touchAction: 'manipulation' }}
                        title={item.quantity <= 1 ? 'Supprimer cet article' : 'Diminuer (-1)'}
                      >
                        {item.quantity <= 1 ? (
                          <Trash2 className="w-4 h-4 text-rose-500" />
                        ) : (
                          <Minus className="w-4 h-4 stroke-[2.5]" />
                        )}
                      </button>

                      {/* Quantité centrale */}
                      <span className={`min-w-[32px] text-center font-black text-sm font-mono select-none px-1 relative z-20 ${isRoyal ? 'text-[#1D4ED8]' : 'text-amber-300'}`}>
                        {item.quantity}
                      </span>

                      {/* Bouton [+] */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playTapBeep();
                          onUpdateQuantity(item.id, 1);
                        }}
                        className="min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] flex items-center justify-center rounded-lg bg-[#1D4ED8] hover:bg-[#2563EB] text-white font-black active:scale-90 transition-all cursor-pointer border border-blue-400/50 shadow-md shadow-blue-500/30 select-none relative z-30"
                        style={{ touchAction: 'manipulation' }}
                        title="Augmenter (+1)"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>

                    {/* Total Ligne */}
                    <div className={`min-w-[70px] text-right font-black text-xs sm:text-sm font-mono ${isRoyal ? 'text-emerald-700' : 'text-emerald-300'}`}>
                      {formatCFA(lineTotal)}
                    </div>

                    {/* Bouton Suppression Directe */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playTapBeep();
                        onRemoveItem(item.id);
                      }}
                      className={`p-1.5 rounded-lg active:scale-90 transition-all cursor-pointer relative z-20 ${
                        isRoyal
                          ? 'text-[#3B62B8] hover:text-rose-600 hover:bg-rose-50'
                          : 'text-blue-200 hover:text-rose-300 hover:bg-rose-900/40'
                      }`}
                      title="Retirer l'article"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 3. Footer d'Encaissement Sticky (Fixé en bas de l'écran) */}
        <div
          className={`shrink-0 p-3 sm:p-4 border-t space-y-3 transition-colors ${
            isRoyal
              ? 'bg-[#F8F9FA] border-[#E2E8F0]'
              : 'bg-[#09142C] border-blue-500/35'
          }`}
        >
          {/* Ligne Récapitulative */}
          <div className="flex items-baseline justify-between">
            <div className={`text-xs font-medium uppercase tracking-wider flex items-center gap-1.5 ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200'}`}>
              <span>Total à Payer</span>
              {itemCount > 0 && <span className={`font-bold ${isRoyal ? 'text-[#1D4ED8]' : 'text-blue-300'}`}>({itemCount} art.)</span>}
            </div>
            <div
              id="desktop-ticket-grand-total"
              className={`text-3xl sm:text-4xl font-black font-mono tracking-tight ${
                isRoyal
                  ? 'text-[#1D4ED8]'
                  : 'text-white drop-shadow-[0_2px_10px_rgba(37,99,235,0.3)]'
              }`}
            >
              {formatCFA(total)}
            </div>
          </div>

          {/* GROS BOUTON ENCAISSEMENT CASH (Vert Fluo) */}
          <button
            id="btn-desktop-cash-checkout"
            type="button"
            disabled={cart.length === 0}
            onClick={onOpenCashPayment}
            className={`w-full py-3.5 px-4 rounded-2xl font-black text-base sm:text-lg flex items-center justify-center gap-2.5 transition-all shadow-xl cursor-pointer ${
              cart.length > 0
                ? 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-green-600 hover:from-emerald-500 hover:to-green-500 active:scale-[0.98] text-white shadow-emerald-900/40 border border-emerald-400/40'
                : isRoyal
                ? 'bg-white text-[#6084D4] border border-[#E2E8F0] cursor-not-allowed opacity-70'
                : 'bg-[#112347] text-blue-300/60 border border-blue-500/30 cursor-not-allowed opacity-60'
            }`}
            style={{ touchAction: 'manipulation' }}
            title="Encaisser en espèces / Calculer la monnaie"
          >
            <Banknote className="w-6 h-6" />
            <span>ENCAISSER ESPÈCES ({formatCFA(total)})</span>
            <ArrowRight className="w-5 h-5 ml-auto" />
          </button>

          {/* Actions Secondaires d'Encaissement */}
          <div className="grid grid-cols-4 gap-1.5">
            {/* Vente Rapide (1-Clic) */}
            <button
              id="btn-desktop-quick-cash"
              type="button"
              disabled={cart.length === 0}
              onClick={onQuickCashCheckout}
              className={`py-2 px-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
                cart.length > 0
                  ? isRoyal
                    ? 'bg-white hover:bg-blue-50 text-[#1D4ED8] border-blue-300 active:scale-95'
                    : 'bg-[#112347] hover:bg-[#172E5C] text-blue-100 border-blue-400/40 active:scale-95'
                  : isRoyal
                  ? 'bg-white/70 text-[#6084D4] border-[#E2E8F0] cursor-not-allowed opacity-65'
                  : 'bg-[#163166]/60 text-blue-300/60 border-blue-500/25 cursor-not-allowed opacity-60'
              }`}
              title="Valider la vente directe sans calcul de monnaie"
            >
              <Zap className={`w-3.5 h-3.5 ${isRoyal ? 'text-[#2563EB]' : 'text-blue-300'}`} />
              <span className="truncate">1-Clic</span>
            </button>

            {/* Crédit Client (Cahier de Dettes) */}
            <button
              id="btn-desktop-credit-client"
              type="button"
              onClick={onOpenCreditModal}
              className={`py-2 px-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer ${
                isRoyal
                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                  : 'bg-rose-900/50 hover:bg-rose-800/70 text-rose-200 border-rose-400/40'
              }`}
              title="Noter au Cahier de Dettes"
            >
              <UserCheck className={`w-3.5 h-3.5 ${isRoyal ? 'text-rose-600' : 'text-rose-300'}`} />
              <span className="truncate">Dette</span>
            </button>

            {/* Imprimer Reçu Thermique */}
            {onOpenPrintReceipt && (
              <button
                id="btn-desktop-print-receipt"
                type="button"
                disabled={cart.length === 0}
                onClick={onOpenPrintReceipt}
                className={`py-2 px-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
                  cart.length > 0
                    ? isRoyal
                      ? 'bg-white hover:bg-emerald-50 text-emerald-700 border-emerald-300 active:scale-95'
                      : 'bg-[#112347] hover:bg-[#172E5C] text-emerald-300 border-emerald-400/40 active:scale-95'
                    : isRoyal
                    ? 'bg-white/70 text-[#6084D4] border-[#E2E8F0] cursor-not-allowed opacity-65'
                    : 'bg-[#163166]/60 text-blue-300/60 border-blue-500/25 cursor-not-allowed opacity-60'
                }`}
                title="Imprimer le ticket sur imprimante thermique 58/80mm"
              >
                <Printer className={`w-3.5 h-3.5 ${isRoyal ? 'text-emerald-600' : 'text-emerald-300'}`} />
                <span className="truncate">Ticket</span>
              </button>
            )}

            {/* Télécharger Facture PDF */}
            {onDownloadPdfReceipt && (
              <button
                id="btn-desktop-download-pdf"
                type="button"
                disabled={cart.length === 0}
                onClick={onDownloadPdfReceipt}
                className={`py-2 px-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
                  cart.length > 0
                    ? isRoyal
                      ? 'bg-white hover:bg-blue-50 text-[#1D4ED8] border-blue-300 active:scale-95'
                      : 'bg-[#112347] hover:bg-[#172E5C] text-blue-200 border-blue-400/40 active:scale-95'
                    : isRoyal
                    ? 'bg-white/70 text-[#6084D4] border-[#E2E8F0] cursor-not-allowed opacity-65'
                    : 'bg-[#163166]/60 text-blue-300/60 border-blue-500/25 cursor-not-allowed opacity-60'
                }`}
                title="Télécharger la facture PDF"
              >
                <FileDown className={`w-3.5 h-3.5 ${isRoyal ? 'text-[#2563EB]' : 'text-blue-300'}`} />
                <span className="truncate">PDF</span>
              </button>
            )}

            {/* Comptabilité SYSCOHADA & Clôture Z */}
            <button
              id="btn-desktop-syscohada"
              type="button"
              onClick={() => {
                playTapBeep();
                setIsSyscohadaOpen(true);
              }}
              className={`py-2 px-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border active:scale-95 transition-all cursor-pointer ${
                isRoyal
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300'
                  : 'bg-emerald-900/50 hover:bg-emerald-800/70 text-emerald-200 border-emerald-400/40'
              }`}
              title="Ouvrir le journal comptable SYSCOHADA & Clôture de Caisse Z"
            >
              <BookOpen className={`w-3.5 h-3.5 shrink-0 ${isRoyal ? 'text-emerald-600' : 'text-emerald-300'}`} />
              <span className="truncate">Compta Z</span>
            </button>
          </div>
        </div>
      </div>

      {/* Visualiseur Lightbox / Loupe interactif */}
      {lightboxImage && (
        <ImageLightboxModal
          isOpen={!!lightboxImage}
          onClose={() => setLightboxImage(null)}
          imageUrl={lightboxImage.url}
          imageAlt={lightboxImage.alt}
          title={lightboxImage.title}
        />
      )}

      {/* Modale Comptabilité SYSCOHADA & Clôture Z */}
      <SyscohadaAccountingModal
        isOpen={isSyscohadaOpen}
        onClose={() => setIsSyscohadaOpen(false)}
        storeId={currentUser?.storeName || currentUser?.storeId || 'default'}
        storeName={currentUser?.storeName || 'Boutique Nanasore'}
      />
    </div>
  );
};

export default DesktopPosRegister;

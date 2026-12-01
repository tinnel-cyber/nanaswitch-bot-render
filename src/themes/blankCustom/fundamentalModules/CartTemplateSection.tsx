import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ShieldCheck,
  Truck,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { CustomSectionInstance, SectionChildBlock } from '../../../types';
import { MoodStyleTokens } from '../moodStyles';
import { DEFAULT_CART_CHILD_BLOCKS } from '../architectModules';
import { formatCFA, playTapBeep, playValidationBeep } from '../../../utils/audio';
import { useStoreCurrency, formatStorePrice } from '../../../utils/currencyEngine';

interface CartTemplateSectionProps {
  section: CustomSectionInstance;
  moodStyle: MoodStyleTokens;
  buttonRadiusClass: string;
  onCheckout?: (cartItems: any[]) => void;
  onContinueShopping?: () => void;
  isAdminPreview?: boolean;
}

export const CartTemplateSection: React.FC<CartTemplateSectionProps> = ({
  section,
  moodStyle,
  buttonRadiusClass,
  onCheckout,
  onContinueShopping,
  isAdminPreview = false
}) => {
  const [cartItems, setCartItems] = useState<any[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('nana_smart_cart');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncCart = () => {
      try {
        const raw = localStorage.getItem('nana_smart_cart');
        setCartItems(raw ? JSON.parse(raw) : []);
      } catch {}
    };
    window.addEventListener('nana_smart_cart_updated', syncCart);
    window.addEventListener('storage', syncCart);
    return () => {
      window.removeEventListener('nana_smart_cart_updated', syncCart);
      window.removeEventListener('storage', syncCart);
    };
  }, []);

  const persistCart = (next: any[]) => {
    setCartItems(next);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('nana_smart_cart', JSON.stringify(next));
        window.dispatchEvent(new CustomEvent('nana_smart_cart_updated'));
      } catch {}
    }
  };

  const updateQty = (idx: number, delta: number) => {
    playTapBeep();
    const next = cartItems
      .map((item, i) => (i === idx ? { ...item, quantity: Math.max(0, (item.quantity || 1) + delta) } : item))
      .filter((item) => (item.quantity || 0) > 0);
    persistCart(next);
  };

  const activeCurrency = useStoreCurrency();
  const formatCFA = (val?: number) => formatStorePrice(val, activeCurrency);
  const totalAmount = cartItems.reduce((sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1), 0);
  const blocks: SectionChildBlock[] =
    section.blocks && section.blocks.length > 0 ? section.blocks : DEFAULT_CART_CHILD_BLOCKS;

  const getVisibilityClass = (vis?: 'all' | 'mobile' | 'desktop') => {
    if (vis === 'mobile') return 'block lg:hidden';
    if (vis === 'desktop') return 'hidden lg:block';
    return 'block';
  };

  const renderChildBlock = (block: SectionChildBlock) => {
    const s = block.settings || {};
    const visClass = getVisibilityClass(block.visibility);

    switch (block.type) {
      case 'cart_promo_note':
        return (
          <div
            key={block.id}
            className={`${visClass} p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 to-sky-50 border border-blue-200 text-xs font-extrabold text-blue-900 text-center`}
          >
            {s.text || '🚚 Livraison express 24h • Paiement à la réception ou Mobile Money'}
          </div>
        );

      case 'cart_items_list':
        return (
          <div key={block.id} className={`${visClass} space-y-3`}>
            {cartItems.length === 0 ? (
              <div className={`p-8 rounded-3xl border border-slate-200 ${moodStyle.cardBg} text-center space-y-3`}>
                <ShoppingBag className="w-10 h-10 mx-auto text-slate-300" />
                <p className={`text-sm font-bold ${moodStyle.textPrimary}`}>
                  {isAdminPreview ? 'Aperçu du Panier Modulaire (Panier actuellement vide)' : 'Votre panier est vide'}
                </p>
                {onContinueShopping && (
                  <button
                    type="button"
                    onClick={onContinueShopping}
                    className={`px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold ${buttonRadiusClass} cursor-pointer transition`}
                  >
                    Découvrir les produits
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {cartItems.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className={`p-3.5 rounded-2xl border border-slate-200 ${moodStyle.cardBg} flex items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.image && (
                        <img src={item.image} alt={item.name} className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <h4 className={`text-xs sm:text-sm font-bold truncate ${moodStyle.textPrimary}`}>{item.name}</h4>
                        <span className="text-xs font-black text-blue-600">{formatCFA(item.price || 0)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center border border-slate-300 rounded-xl bg-white">
                        <button type="button" onClick={() => updateQty(idx, -1)} className="p-1.5 text-slate-600 cursor-pointer">
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-black text-slate-900">{item.quantity || 1}</span>
                        <button type="button" onClick={() => updateQty(idx, 1)} className="p-1.5 text-slate-600 cursor-pointer">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateQty(idx, -(item.quantity || 1))}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">Sous-total panier :</span>
                  <span className="text-lg font-black">{formatCFA(totalAmount)}</span>
                </div>
              </div>
            )}
          </div>
        );

      case 'cart_checkout_cta':
        return (
          <div key={block.id} className={visClass}>
            <button
              type="button"
              disabled={cartItems.length === 0 && !isAdminPreview}
              onClick={() => {
                playValidationBeep();
                onCheckout?.(cartItems);
              }}
              className={`w-full py-3.5 px-6 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black text-sm ${buttonRadiusClass} shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 cursor-pointer transition`}
            >
              <span>{s.ctaLabel || 'Valider ma Commande'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        );

      case 'cart_trust_badges':
        return (
          <div key={block.id} className={`${visClass} grid grid-cols-1 sm:grid-cols-3 gap-2.5`}>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-700">
              <Truck className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Livraison Express 24h</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-700">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Wave, Orange, MTN & Cash</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Satisfait ou Échangé</span>
            </div>
          </div>
        );

      case 'custom_text':
        return (
          <div key={block.id} className={`${visClass} p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-blue-900`}>
            {s.text || 'Assistance WhatsApp disponible 7j/7.'}
          </div>
        );

      case 'custom_divider':
        return <hr key={block.id} className={`${visClass} border-slate-200/80`} />;

      default:
        return null;
    }
  };

  return (
    <section className={`py-10 sm:py-14 ${moodStyle.sectionAltBg}`}>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className={`text-xl sm:text-2xl font-black ${moodStyle.textPrimary}`}>
            {section.title || 'Votre Panier'}
          </h2>
          <span className="text-xs font-bold text-slate-500">
            {cartItems.reduce((s, i) => s + (i.quantity || 1), 0)} article(s)
          </span>
        </div>

        {blocks.filter((b) => b.visible !== false).map((block) => renderChildBlock(block))}
      </div>
    </section>
  );
};

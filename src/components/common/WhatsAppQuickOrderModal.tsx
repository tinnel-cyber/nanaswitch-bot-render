import React, { useEffect, useMemo, useState } from 'react';
import { X, MessageCircle, User, Phone, MapPin, CheckCircle2, Loader2, ShieldCheck, ExternalLink } from 'lucide-react';
import { formatCFA, playTapBeep, playValidationBeep } from '../../utils/audio';
import { recordUnifiedOrder } from '../../utils/supabaseDataService';
import { saveCustomerOrderEverywhere, StoreCustomerOrder } from '../../services/orderSyncService';
import { notifyMerchantNewOrder } from '../../services/PushNotificationService';

export interface WhatsAppQuickOrderPayload {
  storeId?: string;
  storeName: string;
  vendorWhatsapp: string;
  productId?: string;
  productName: string;
  productPrice: number;
  productImage?: string;
  quantity: number;
  variantLabel?: string;
  productUrl?: string;
}

export interface WhatsAppQuickOrderLegacyProduct {
  id?: string;
  name: string;
  price: number;
  image?: string;
  category?: string;
}

export interface WhatsAppQuickOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload?: WhatsAppQuickOrderPayload | null;
  // Rétrocompatibilité pour les composants passant directement le produit
  product?: WhatsAppQuickOrderLegacyProduct | null;
  initialQuantity?: number;
  storeName?: string;
  whatsappPhone?: string;
  storeId?: string;
  getProductWhatsAppUrl?: (product: any) => string;
}

const BUYER_PROFILE_KEY = 'nana_buyer_quick_profile_v1';

export const WhatsAppQuickOrderModal: React.FC<WhatsAppQuickOrderModalProps> = ({
  isOpen,
  onClose,
  payload,
  product,
  initialQuantity = 1,
  storeName,
  whatsappPhone,
  storeId,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [lastWaUrl, setLastWaUrl] = useState<string>('');
  const [lastOrderNumber, setLastOrderNumber] = useState<string>('');

  // Normalise payload ou props directes pour garantir l'ouverture dans tous les thèmes
  const resolvedPayload = useMemo<WhatsAppQuickOrderPayload | null>(() => {
    if (payload) return payload;
    if (!product) return null;
    return {
      storeId: storeId || '',
      storeName: storeName || 'Boutique',
      vendorWhatsapp: whatsappPhone || '',
      productId: product.id || 'prod',
      productName: product.name,
      productPrice: Number(product.price) || 0,
      productImage: product.image,
      quantity: Math.max(1, Number(initialQuantity) || 1),
      variantLabel: product.category,
      productUrl: typeof window !== 'undefined' ? window.location.href : undefined,
    };
  }, [payload, product, initialQuantity, storeName, whatsappPhone, storeId]);

  // Pré-remplir automatiquement depuis la mémoire client (localStorage)
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSentSuccess(false);
    setLastWaUrl('');
    setLastOrderNumber('');
    try {
      const raw = localStorage.getItem(BUYER_PROFILE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.name && !customerName) setCustomerName(String(saved.name));
        if (saved?.phone && !customerPhone) setCustomerPhone(String(saved.phone));
        if (saved?.address && !deliveryAddress) setDeliveryAddress(String(saved.address));
      }
    } catch {}
  }, [isOpen]);

  if (!isOpen || !resolvedPayload) return null;

  const qty = Math.max(1, Number(resolvedPayload.quantity) || 1);
  const unitPrice = Number(resolvedPayload.productPrice) || 0;
  const totalAmount = unitPrice * qty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();
    const cleanAddr = deliveryAddress.trim();
    const cleanNote = note.trim();

    if (!cleanName || !cleanPhone || !cleanAddr) {
      setError('Veuillez renseigner votre nom, téléphone et lieu de livraison.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    playValidationBeep();

    // 1. Mémoriser les coordonnées du client pour ses prochaines commandes (1-clic)
    try {
      localStorage.setItem(
        BUYER_PROFILE_KEY,
        JSON.stringify({ name: cleanName, phone: cleanPhone, address: cleanAddr })
      );
    } catch {}

    const now = Date.now();
    const orderNumber = `WA-${now.toString().slice(-6)}`;
    const orderId = `wa_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const resolvedStoreId = (resolvedPayload.storeId || storeId || '').trim();
    const itemLabel = resolvedPayload.variantLabel
      ? `${resolvedPayload.productName} (${resolvedPayload.variantLabel})`
      : resolvedPayload.productName;

    // 2. Construire le message WhatsApp structuré & complet pour le vendeur
    const cleanVendorWa = String(resolvedPayload.vendorWhatsapp || whatsappPhone || '').replace(/[^0-9]/g, '');
    const link = resolvedPayload.productUrl || (typeof window !== 'undefined' ? window.location.href : '');
    const lines = [
      `🛍️ *NOUVELLE COMMANDE #${orderNumber} — ${resolvedPayload.storeName || 'Boutique'}*`,
      `━━━━━━━━━━━━━━━━━━`,
      `📦 *Produit :* ${itemLabel}`,
      `🔢 *Quantité :* ${qty}`,
      `💰 *Total :* ${formatCFA(totalAmount)}`,
      ``,
      `👤 *Client :* ${cleanName}`,
      `📞 *Téléphone :* ${cleanPhone}`,
      `📍 *Livraison :* ${cleanAddr}`,
      cleanNote ? `📝 *Note :* ${cleanNote}` : '',
      link ? `🔗 *Lien :* ${link}` : '',
    ].filter(Boolean);

    const waUrl = cleanVendorWa
      ? `https://wa.me/${cleanVendorWa}?text=${encodeURIComponent(lines.join('\n'))}`
      : `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;

    // 3. Enregistrement complet : Base de données (Supabase/Firestore), Caisse POS (LocalStorage/IndexedDB + événements) & Notification Vendeur
    if (resolvedStoreId) {
      const storeOrder: StoreCustomerOrder = {
        id: orderId,
        orderNumber,
        storeId: resolvedStoreId,
        type: 'BON_COMMANDE',
        status: 'PENDING',
        date: new Date(now).toISOString().split('T')[0],
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerAddress: cleanAddr,
        deliveryAddress: cleanAddr,
        items: [
          {
            productId: resolvedPayload.productId || 'prod',
            productName: itemLabel,
            quantity: qty,
            unitPrice,
            totalPrice: totalAmount,
            image: resolvedPayload.productImage || '',
          } as any,
        ],
        subtotal: totalAmount,
        discount: 0,
        total: totalAmount,
        totalAmount,
        depositAmount: 0,
        remainingBalance: totalAmount,
        paymentMethod: 'WHATSAPP_COD',
        paymentStatus: 'À ENCAISSER À LA LIVRAISON (WhatsApp)',
        deliveryStatus: 'Nouvelle commande',
        notes: cleanNote || 'Commande Express WhatsApp',
        createdByName: 'Commande WhatsApp',
        createdAt: now,
        timestamp: now,
        createdAtFormatted: new Date(now).toLocaleString('fr-FR'),
      };

      const persistenceTasks = Promise.allSettled([
        // a) Caisse POS + LocalStorage + IndexedDB + événements temps réel + persistCustomerOrder(order, storeId)
        saveCustomerOrderEverywhere(storeOrder, resolvedStoreId),
        // b) Table unifiée Supabase SQL (public.orders + app_registry) & miroir orders
        recordUnifiedOrder({
          orderId,
          orderNumber,
          storeId: resolvedStoreId,
          storeName: resolvedPayload.storeName,
          customerName: cleanName,
          customerPhone: cleanPhone,
          customerCity: cleanAddr,
          deliveryAddress: cleanAddr,
          paymentMethod: 'WhatsApp (Paiement à la livraison)',
          items: [
            {
              productId: resolvedPayload.productId || 'prod',
              name: itemLabel,
              price: unitPrice,
              quantity: qty,
              variant: resolvedPayload.variantLabel || 'Standard',
              image: resolvedPayload.productImage || '',
            },
          ],
          subtotal: totalAmount,
          deliveryFee: 0,
          total: totalAmount,
          sourceModule: 'whatsapp_quick_order',
          status: 'pending',
          notes: cleanNote || 'Commande Express WhatsApp',
        }),
        // c) Notification temps réel au vendeur (Pulse / Push / Wameet)
        notifyMerchantNewOrder({
          merchantId: resolvedStoreId,
          storeId: resolvedStoreId,
          customerName: cleanName,
          orderTotal: totalAmount,
          productName: itemLabel,
          orderId: orderNumber,
        }),
      ]);

      // Attendre brièvement la persistance (max 800ms) sans jamais bloquer l'envoi WhatsApp
      await Promise.race([
        persistenceTasks,
        new Promise((resolve) => setTimeout(resolve, 800)),
      ]);
    }

    setLastWaUrl(waUrl);
    setLastOrderNumber(orderNumber);
    setIsSubmitting(false);
    setSentSuccess(true);

    if (typeof window !== 'undefined') {
      const popup = window.open(waUrl, '_blank', 'noopener,noreferrer');
      // Si la popup est bloquée sur mobile, garder la modale ouverte avec le bouton direct WhatsApp
      if (popup) {
        setTimeout(() => {
          onClose();
        }, 1200);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[10050] bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-600 to-green-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black tracking-tight truncate">
                Commander sur WhatsApp
              </h3>
              <p className="text-[11px] text-emerald-100 truncate">
                {resolvedPayload.storeName} • {formatCFA(totalAmount)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onClose();
            }}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Résumé compact du produit */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center gap-3">
          {resolvedPayload.productImage && (
            <img
              src={resolvedPayload.productImage}
              alt={resolvedPayload.productName}
              className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-black text-slate-900 truncate">
              {resolvedPayload.productName}
            </div>
            <div className="text-[11px] text-slate-500 font-semibold">
              Quantité : <strong className="text-slate-800">{qty}</strong>
              {resolvedPayload.variantLabel ? ` • ${resolvedPayload.variantLabel}` : ''}
            </div>
          </div>
          <div className="text-sm font-black text-emerald-700 shrink-0">
            {formatCFA(totalAmount)}
          </div>
        </div>

        {/* Formulaire Express 3 champs */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {sentSuccess ? (
            <div className="py-5 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="text-sm font-black text-slate-900">
                Commande {lastOrderNumber ? `#${lastOrderNumber} ` : ''}enregistrée !
              </div>
              <p className="text-xs text-slate-500">
                Votre commande a été transmise au vendeur. Si WhatsApp ne s&apos;est pas ouvert automatiquement, cliquez ci-dessous :
              </p>
              {lastWaUrl && (
                <a
                  href={lastWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setTimeout(onClose, 400)}
                  className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-xs sm:text-sm shadow-lg shadow-emerald-600/25 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Ouvrir WhatsApp maintenant</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Votre nom complet *</span>
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ex: Amina Ouédraogo"
                  className="w-full rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Votre numéro WhatsApp / Téléphone *</span>
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Ex: +226 70 00 00 00"
                  className="w-full rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Ville / Quartier (adresse de livraison) *</span>
                </label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Ex: Ouaga, Patte d'Oie — près de la pharmacie"
                  className="w-full rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition"
                />
              </div>

              <div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Note facultative (couleur, taille, heure souhaitée...)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 px-3.5 py-2 text-xs text-slate-800 outline-none transition"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 disabled:opacity-60 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 transition cursor-pointer active:scale-[0.99]"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageCircle className="w-4 h-4 fill-white/20" />
                )}
                <span>Confirmer &amp; Envoyer sur WhatsApp</span>
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[10.5px] text-slate-400 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Vos infos sont mémorisées pour commander en 1 clic la prochaine fois</span>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

export default WhatsAppQuickOrderModal;

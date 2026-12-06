import React, { useEffect, useState } from 'react';
import { X, MessageCircle, User, Phone, MapPin, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { formatCFA, playTapBeep, playValidationBeep } from '../../utils/audio';
import { persistCustomerOrder } from '../../utils/supabaseDataService';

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

interface WhatsAppQuickOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: WhatsAppQuickOrderPayload | null;
}

const BUYER_PROFILE_KEY = 'nana_buyer_quick_profile_v1';

export const WhatsAppQuickOrderModal: React.FC<WhatsAppQuickOrderModalProps> = ({
  isOpen,
  onClose,
  payload,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);

  // Pré-remplir automatiquement depuis la mémoire client (localStorage)
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSentSuccess(false);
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

  if (!isOpen || !payload) return null;

  const qty = Math.max(1, Number(payload.quantity) || 1);
  const totalAmount = (Number(payload.productPrice) || 0) * qty;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();
    const cleanAddr = deliveryAddress.trim();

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

    // 2. Sauvegarde non-bloquante de la commande dans Supabase (Dashboard / Caisse vendeur)
    try {
      const orderId = `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      if (payload.storeId) {
        await persistCustomerOrder({
          id: orderId,
          storeId: payload.storeId,
          customerName: cleanName,
          customerPhone: cleanPhone,
          deliveryAddress: cleanAddr,
          notes: note.trim() || undefined,
          paymentMethod: 'WHATSAPP_COD',
          status: 'pending',
          total: totalAmount,
          items: [
            {
              productId: payload.productId || 'prod',
              name: payload.variantLabel ? `${payload.productName} (${payload.variantLabel})` : payload.productName,
              price: payload.productPrice,
              quantity: qty,
              image: payload.productImage || '',
            },
          ],
          createdAt: Date.now(),
        } as any);
      }
    } catch (dbErr) {
      console.warn('[WhatsAppQuickOrder] Persistence fallback (WhatsApp continue):', dbErr);
    }

    // 3. Construire le message WhatsApp structuré & complet pour le vendeur
    const cleanVendorWa = String(payload.vendorWhatsapp || '').replace(/[^0-9]/g, '');
    const link = payload.productUrl || (typeof window !== 'undefined' ? window.location.href : '');
    const lines = [
      `🛍️ *NOUVELLE COMMANDE — ${payload.storeName || 'Boutique'}*`,
      `━━━━━━━━━━━━━━━━━━`,
      `📦 *Produit :* ${payload.productName}${payload.variantLabel ? ` (${payload.variantLabel})` : ''}`,
      `🔢 *Quantité :* ${qty}`,
      `💰 *Total :* ${formatCFA(totalAmount)}`,
      ``,
      `👤 *Client :* ${cleanName}`,
      `📞 *Téléphone :* ${cleanPhone}`,
      `📍 *Livraison :* ${cleanAddr}`,
      note.trim() ? `📝 *Note :* ${note.trim()}` : '',
      link ? `🔗 *Lien :* ${link}` : '',
    ].filter(Boolean);

    const waUrl = cleanVendorWa
      ? `https://wa.me/${cleanVendorWa}?text=${encodeURIComponent(lines.join('\n'))}`
      : `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;

    setIsSubmitting(false);
    setSentSuccess(true);

    if (typeof window !== 'undefined') {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    }

    setTimeout(() => {
      onClose();
    }, 900);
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
                {payload.storeName} • {formatCFA(totalAmount)}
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
          {payload.productImage && (
            <img
              src={payload.productImage}
              alt={payload.productName}
              className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-black text-slate-900 truncate">
              {payload.productName}
            </div>
            <div className="text-[11px] text-slate-500 font-semibold">
              Quantité : <strong className="text-slate-800">{qty}</strong>
              {payload.variantLabel ? ` • ${payload.variantLabel}` : ''}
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
            <div className="py-6 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="text-sm font-black text-slate-900">
                Commande prête sur WhatsApp !
              </div>
              <p className="text-xs text-slate-500">
                Appuyez sur Envoyer dans WhatsApp pour finaliser avec le vendeur.
              </p>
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

import React, { useState } from 'react';
import { X, Headphones, MessageCircle, Store, Phone, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { playTapBeep, playValidationBeep } from '../../utils/audio';
import { supabase } from '@/lib/supabase';

export interface ConciergeStoreRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  conciergeWhatsapp?: string;
}

const BUSINESS_TYPES = [
  { id: 'ecommerce', label: '🛍️ Boutique produits physiques' },
  { id: 'service', label: '🛠️ Prestation de service' },
  { id: 'digital', label: '💻 Produits digitaux / Formations' },
  { id: 'livestream', label: '📺 Live Shopping / Stream' },
];

const DEFAULT_CONCIERGE_WHATSAPP =
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_CONCIERGE_WHATSAPP) ||
  '22670000000';

export const ConciergeStoreRequestModal: React.FC<ConciergeStoreRequestModalProps> = ({
  isOpen,
  onClose,
  conciergeWhatsapp,
}) => {
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState('ecommerce');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanStore = storeName.trim();
    const cleanPhone = phone.trim();

    if (!cleanStore || !cleanPhone) {
      setError('Veuillez renseigner le nom de votre boutique/activité et votre numéro WhatsApp.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    playValidationBeep();

    const typeLabel = BUSINESS_TYPES.find((t) => t.id === businessType)?.label || businessType;

    // 1. Sauvegarde locale + tentative Supabase non-bloquante
    try {
      const existing = JSON.parse(localStorage.getItem('nana_concierge_requests_v1') || '[]');
      existing.unshift({
        storeName: cleanStore,
        phone: cleanPhone,
        businessType,
        note: note.trim(),
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem('nana_concierge_requests_v1', JSON.stringify(existing.slice(0, 20)));
    } catch {}

    try {
      await supabase.from('concierge_store_requests').insert({
        store_name: cleanStore,
        whatsapp_phone: cleanPhone,
        business_type: businessType,
        note: note.trim() || null,
        status: 'pending',
      });
    } catch {
      // Non bloquant : la redirection WhatsApp fonctionne même si la table n'est pas encore créée
    }

    // 2. Redirection WhatsApp vers l'équipe / expert Nanasore
    const targetWa = String(conciergeWhatsapp || DEFAULT_CONCIERGE_WHATSAPP).replace(/[^0-9]/g, '');
    const waLines = [
      'Bonjour ! Je souhaite qu’un expert crée ma boutique pro clé en main 🚀',
      '',
      `• Nom de ma boutique / activité : *${cleanStore}*`,
      `• Mon WhatsApp : ${cleanPhone}`,
      `• Type d'activité : ${typeLabel}`,
      note.trim() ? `• Détails : ${note.trim()}` : '',
    ].filter(Boolean);

    if (targetWa) {
      window.open(
        `https://wa.me/${targetWa}?text=${encodeURIComponent(waLines.join('\n'))}`,
        '_blank',
        'noopener,noreferrer'
      );
    }

    setIsSubmitting(false);
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-[10050] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black leading-tight truncate">
                Faire créer ma boutique par un expert
              </h3>
              <p className="text-[11px] text-emerald-100 truncate">
                Clé en main avec un vrai thème pro façon Shopify
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer transition shrink-0"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {submitted ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-base font-black text-slate-900">Demande envoyée !</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Un expert ou Ambassadeur Nanasore va configurer votre boutique <strong>{storeName}</strong> et vous transférer le contrôle complet en 1 clic sur WhatsApp.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs cursor-pointer transition"
              >
                Fermer
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {error && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Nom de votre boutique ou activité *</span>
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Ex: Boutique Amina Mode, Studio Design..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Votre numéro WhatsApp *</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ex: +226 70 00 00 00"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Type d&apos;activité *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {BUSINESS_TYPES.map((t) => {
                    const active = businessType === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          setBusinessType(t.id);
                        }}
                        className={`p-2 rounded-xl border text-left text-[11px] font-bold transition cursor-pointer ${
                          active
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-900 ring-1 ring-emerald-200'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ce que vous vendez (facultatif)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ex: Chaussures, téléphones, coiffure, formations..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-600 px-3.5 py-2 text-xs text-slate-900 outline-none transition"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Vous gardez 100 % de la propriété et de vos encaissements dès le transfert.</span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 cursor-pointer transition disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageCircle className="w-4 h-4 shrink-0" />
                )}
                <span>Envoyer ma demande sur WhatsApp</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConciergeStoreRequestModal;

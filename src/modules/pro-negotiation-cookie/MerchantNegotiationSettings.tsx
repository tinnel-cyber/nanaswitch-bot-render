import React, { useState } from "react";
import { Save, ShieldCheck, Sliders, Clock, Lock, AlertCircle } from "lucide-react";
import { MerchantNegotiationConfig } from "./types";

interface MerchantNegotiationSettingsProps {
  productId: string;
  productName: string;
  displayedPrice: number;
  currency?: string;
  initialConfig?: Partial<MerchantNegotiationConfig>;
  onSave: (config: MerchantNegotiationConfig) => Promise<void> | void;
}

export const MerchantNegotiationSettings: React.FC<MerchantNegotiationSettingsProps> = ({
  productId,
  productName,
  displayedPrice,
  currency = "F CFA",
  initialConfig,
  onSave,
}) => {
  const [config, setConfig] = useState<MerchantNegotiationConfig>({
    productId,
    enabled: initialConfig?.enabled ?? true,
    displayedPrice,
    minSecretPrice:
      initialConfig?.minSecretPrice ?? Math.max(1, Math.round(displayedPrice * 0.85)),
    maxAttempts: initialConfig?.maxAttempts ?? 3,
    offerExpiryMinutes: initialConfig?.offerExpiryMinutes ?? 15,
    cooldownHours: initialConfig?.cooldownHours ?? 24,
  });

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const maxDiscountPct =
    displayedPrice > 0
      ? Math.max(0, Math.round(((displayedPrice - config.minSecretPrice) / displayedPrice) * 100))
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (config.enabled) {
      if (!config.minSecretPrice || config.minSecretPrice <= 0) {
        setErrorMsg("Le prix minimum doit être supérieur à 0.");
        return;
      }
      if (config.minSecretPrice >= displayedPrice) {
        setErrorMsg("Le prix minimum secret doit être strictement inférieur au prix affiché.");
        return;
      }
    }

    setSaving(true);
    try {
      await onSave(config);
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2500);
    } catch (err: any) {
      setErrorMsg(
        err?.message || "Impossible d'enregistrer les réglages. Vérifiez votre connexion."
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-xl bg-[#F7F8FC] border border-blue-100 px-3.5 py-2.5 text-sm font-semibold text-[#0F2460] focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none transition";

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-white/95 backdrop-blur-md p-5 sm:p-6 border border-white shadow-[0_14px_40px_-15px_rgba(30,64,175,0.16)] ring-1 ring-blue-900/5 space-y-5 max-w-xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
            <Sliders className="h-3.5 w-3.5" />
            Négociation Pro
          </p>
          <h2 className="text-base font-extrabold text-[#0F2460] mt-0.5">{productName}</h2>
          <p className="text-xs text-slate-500">
            Prix public affiché :{" "}
            <strong>
              {displayedPrice.toLocaleString("fr-FR")} {currency}
            </strong>
          </p>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <span className="text-xs font-semibold text-slate-700">Activer</span>
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
            className="h-4 w-4 rounded border-blue-300 text-[#1D4ED8]"
          />
        </label>
      </div>

      {config.enabled && (
        <div className="space-y-4 pt-2 border-t border-blue-100/80">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Prix minimum secret ({currency}) *
              </label>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#1E3A8A]">
                Remise max : -{maxDiscountPct}%
              </span>
            </div>
            <input
              type="number"
              required
              min={1}
              max={displayedPrice - 1}
              value={config.minSecretPrice}
              onChange={(e) =>
                setConfig({ ...config, minSecretPrice: Number(e.target.value) })
              }
              className={inputClass}
            />
            <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              Strictement confidentiel : évalué uniquement côté serveur.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nombre max de tentatives
              </label>
              <select
                value={config.maxAttempts}
                onChange={(e) =>
                  setConfig({ ...config, maxAttempts: Number(e.target.value) })
                }
                className={inputClass}
              >
                <option value={2}>2 propositions</option>
                <option value={3}>3 propositions (recommandé)</option>
                <option value={4}>4 propositions</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Compteur après accord
              </label>
              <select
                value={config.offerExpiryMinutes}
                onChange={(e) =>
                  setConfig({ ...config, offerExpiryMinutes: Number(e.target.value) })
                }
                className={inputClass}
              >
                <option value={10}>10 minutes</option>
                <option value={15}>15 minutes (recommandé)</option>
                <option value={20}>20 minutes</option>
                <option value={30}>30 minutes</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        {savedMsg ? (
          <span className="text-xs font-bold text-emerald-600">
            Réglages enregistrés !
          </span>
        ) : (
          <span className="text-[11px] text-slate-400">
            Blocage automatique 24 h après expiration
          </span>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#2563EB] hover:brightness-110 px-5 py-2.5 text-xs font-bold text-white shadow-md transition disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Enregistrement..." : "Enregistrer"}
        </button>
      </div>
    </form>
  );
};

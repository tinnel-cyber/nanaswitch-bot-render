import React, { useState } from "react";
import {
  Save,
  Sparkles,
  Plus,
  Trash2,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  AlertCircle,
} from "lucide-react";
import {
  ProductDiagnosticConfig,
  DiagnosticCategoryType,
  OptionCompatibilityFlag,
  AlternativeProductInfo,
  DIAGNOSTIC_TEMPLATES,
} from "./types";

interface MerchantDiagnosticBuilderProps {
  productId: string;
  productName: string;
  initialConfig?: Partial<ProductDiagnosticConfig>;
  availableProducts?: AlternativeProductInfo[];
  onSave: (config: ProductDiagnosticConfig) => Promise<void> | void;
}

export const MerchantDiagnosticBuilder: React.FC<MerchantDiagnosticBuilderProps> = ({
  productId,
  productName,
  initialConfig,
  availableProducts = [],
  onSave,
}) => {
  const defaultTemplate = DIAGNOSTIC_TEMPLATES.cosmetic;

  const [config, setConfig] = useState<ProductDiagnosticConfig>({
    productId,
    enabled: initialConfig?.enabled ?? true,
    categoryType: initialConfig?.categoryType || defaultTemplate.categoryType,
    headline: initialConfig?.headline || defaultTemplate.headline,
    subheadline: initialConfig?.subheadline || defaultTemplate.subheadline,
    questions: initialConfig?.questions
      ? initialConfig.questions.map((q) => ({ ...q, options: q.options.map((o) => ({ ...o })) }))
      : defaultTemplate.questions.map((q) => ({ ...q, options: q.options.map((o) => ({ ...o })) })),
    highMatchTitle: initialConfig?.highMatchTitle || defaultTemplate.highMatchTitle,
    highMatchAdvice: initialConfig?.highMatchAdvice || defaultTemplate.highMatchAdvice,
    cautionMatchTitle: initialConfig?.cautionMatchTitle || defaultTemplate.cautionMatchTitle,
    cautionMatchAdvice: initialConfig?.cautionMatchAdvice || defaultTemplate.cautionMatchAdvice,
    lowMatchTitle: initialConfig?.lowMatchTitle || defaultTemplate.lowMatchTitle,
    lowMatchAdvice: initialConfig?.lowMatchAdvice || defaultTemplate.lowMatchAdvice,
    alternativeProduct: initialConfig?.alternativeProduct || null,
  });

  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const applyTemplate = (cat: Exclude<DiagnosticCategoryType, "custom">) => {
    const tpl = DIAGNOSTIC_TEMPLATES[cat];
    setConfig((prev) => ({
      ...prev,
      ...tpl,
      questions: tpl.questions.map((q) => ({ ...q, options: q.options.map((o) => ({ ...o })) })),
      productId,
      alternativeProduct: prev.alternativeProduct,
    }));
  };

  const addQuestion = () => {
    if (config.questions.length >= 4) return;
    const ts = Date.now();
    setConfig((prev) => ({
      ...prev,
      categoryType: "custom",
      questions: [
        ...prev.questions,
        {
          id: `q_${ts}`,
          question: "Nouvelle question rapide",
          options: [
            { id: `opt_${ts}_1`, label: "Option idéale", scoreDelta: 15, flag: "optimal" },
            { id: `opt_${ts}_2`, label: "Option avec précaution", scoreDelta: 0, flag: "caution" },
          ],
        },
      ],
    }));
  };

  const removeQuestion = (qIdx: number) => {
    setConfig((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== qIdx),
    }));
  };

  const updateQuestionText = (qIdx: number, text: string) => {
    setConfig((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === qIdx ? { ...q, question: text } : q)),
    }));
  };

  // Mise à jour strictement immuable (aucune mutation directe, compatible React StrictMode)
  const addOption = (qIdx: number) => {
    const newOptId = `opt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setConfig((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) =>
        i === qIdx
          ? {
              ...q,
              options: [
                ...q.options,
                { id: newOptId, label: "Nouveau choix", scoreDelta: 10, flag: "optimal" },
              ],
            }
          : q
      ),
    }));
  };

  const removeOption = (qIdx: number, oIdx: number) => {
    setConfig((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) =>
        i === qIdx ? { ...q, options: q.options.filter((_, j) => j !== oIdx) } : q
      ),
    }));
  };

  const updateOption = (
    qIdx: number,
    oIdx: number,
    field: "label" | "flag" | "scoreDelta",
    value: string | number
  ) => {
    setConfig((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => {
        if (i !== qIdx) return q;
        return {
          ...q,
          options: q.options.map((opt, j) => {
            if (j !== oIdx) return opt;
            const updated = { ...opt, [field]: value };
            if (field === "flag") {
              updated.scoreDelta =
                value === "optimal" ? 15 : value === "caution" ? 0 : -25;
            }
            return updated;
          }),
        };
      }),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (config.enabled && config.questions.length === 0) {
      setErrorMsg("Ajoutez au moins une question pour activer le diagnostic.");
      return;
    }

    setSaving(true);
    try {
      await onSave(config);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } catch (err: any) {
      setErrorMsg(
        err?.message || "Impossible d'enregistrer le diagnostic. Vérifiez votre connexion."
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-xl bg-[#F7F8FC] border border-blue-100 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 outline-none transition";

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl bg-white/95 backdrop-blur-md p-5 sm:p-7 border border-white shadow-[0_16px_45px_-15px_rgba(30,64,175,0.16)] ring-1 ring-blue-900/5 space-y-6 max-w-3xl"
    >
      {/* En-tête */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5" />
            Diagnostic Express Client
          </p>
          <h2 className="text-lg font-extrabold text-[#0F2460] mt-0.5">{productName}</h2>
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
        <>
          {/* Modèles prêts en 1 clic */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8]" />
              Charger un modèle prêt en 1 clic
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: "cosmetic" as const, label: "Cosmétique / Peau" },
                { id: "course" as const, label: "Formation / Cours" },
                { id: "digital" as const, label: "Produit Digital" },
              ].map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl.id)}
                  className={`rounded-xl py-2.5 px-3 text-xs font-bold border transition ${
                    config.categoryType === tpl.id
                      ? "bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] text-white border-[#1D4ED8] shadow-sm"
                      : "bg-[#F7F8FC] hover:bg-blue-50 text-slate-700 border-blue-100"
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Titres d'accroche */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Titre d&apos;invitation
              </label>
              <input
                type="text"
                value={config.headline}
                onChange={(e) => setConfig({ ...config, headline: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sous-titre
              </label>
              <input
                type="text"
                value={config.subheadline}
                onChange={(e) => setConfig({ ...config, subheadline: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          {/* Questions (max 4) */}
          <div className="space-y-4 pt-2 border-t border-blue-100/80">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F2460]">
                Questions du diagnostic ({config.questions.length}/4 max)
              </h3>
              {config.questions.length < 4 && (
                <button
                  type="button"
                  onClick={addQuestion}
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] px-3 py-1.5 text-xs font-bold border border-blue-200 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter une question
                </button>
              )}
            </div>

            {config.questions.map((q, qIdx) => (
              <div
                key={q.id}
                className="rounded-2xl bg-[#F7F8FC] border border-blue-100 p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#1E3A8A] px-2 py-0.5 text-[11px] font-bold text-white">
                    Q{qIdx + 1}
                  </span>
                  <input
                    type="text"
                    value={q.question}
                    onChange={(e) => updateQuestionText(qIdx, e.target.value)}
                    className="flex-1 rounded-xl bg-white border border-blue-100 px-3 py-2 text-xs sm:text-sm font-bold text-[#0F2460] outline-none focus:border-[#2563EB]"
                  />
                  {config.questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuestion(qIdx)}
                      aria-label="Supprimer cette question"
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="space-y-2 pl-2">
                  {q.options.map((opt, oIdx) => (
                    <div key={opt.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <input
                        type="text"
                        value={opt.label}
                        onChange={(e) => updateOption(qIdx, oIdx, "label", e.target.value)}
                        className="flex-1 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-medium"
                      />
                      <select
                        value={opt.flag}
                        onChange={(e) =>
                          updateOption(
                            qIdx,
                            oIdx,
                            "flag",
                            e.target.value as OptionCompatibilityFlag
                          )
                        }
                        className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <option value="optimal">Adapté (+15)</option>
                        <option value="caution">Avec précaution (0)</option>
                        <option value="incompatible">Déconseillé (-25)</option>
                      </select>
                      {q.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeOption(qIdx, oIdx)}
                          aria-label="Supprimer cette option"
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addOption(qIdx)}
                    className="text-[11px] font-bold text-[#1D4ED8] hover:underline pt-1 inline-flex items-center gap-1"
                  >
                    <Plus className="h-3 w-3" /> Ajouter un choix
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Conseils personnalisés selon les 3 verdicts */}
          <div className="space-y-3 pt-2 border-t border-blue-100/80">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F2460]">
              Messages de verdict & produit alternatif
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1.5">
                <p className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Très adapté
                </p>
                <textarea
                  rows={3}
                  value={config.highMatchAdvice}
                  onChange={(e) => setConfig({ ...config, highMatchAdvice: e.target.value })}
                  className="w-full rounded-xl bg-white border border-emerald-200 p-2 text-xs"
                />
              </div>

              <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3 space-y-1.5">
                <p className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5" /> Avec précaution
                </p>
                <textarea
                  rows={3}
                  value={config.cautionMatchAdvice}
                  onChange={(e) => setConfig({ ...config, cautionMatchAdvice: e.target.value })}
                  className="w-full rounded-xl bg-white border border-amber-200 p-2 text-xs"
                />
              </div>

              <div className="rounded-2xl bg-rose-50/70 border border-rose-200 p-3 space-y-1.5">
                <p className="text-[11px] font-bold text-rose-800 flex items-center gap-1">
                  <XCircle className="h-3.5 w-3.5" /> Peu adapté
                </p>
                <textarea
                  rows={3}
                  value={config.lowMatchAdvice}
                  onChange={(e) => setConfig({ ...config, lowMatchAdvice: e.target.value })}
                  className="w-full rounded-xl bg-white border border-rose-200 p-2 text-xs"
                />
              </div>
            </div>

            {availableProducts.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Produit alternatif à proposer si ce produit est déconseillé (optionnel)
                </label>
                <select
                  value={config.alternativeProduct?.id || ""}
                  onChange={(e) => {
                    const found = availableProducts.find((p) => p.id === e.target.value) || null;
                    setConfig({ ...config, alternativeProduct: found });
                  }}
                  className={inputClass}
                >
                  <option value="">Aucun produit alternatif</option>
                  {availableProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        {savedToast ? (
          <span className="text-xs font-bold text-emerald-600">Diagnostic enregistré !</span>
        ) : (
          <span className="text-[11px] text-slate-400">
            Recommandé pour cosmétiques, formations & produits digitaux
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

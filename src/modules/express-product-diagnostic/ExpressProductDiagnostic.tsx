import React, { useState } from "react";
import {
  ClipboardCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  Loader2,
  ChevronLeft,
  UserCheck,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import {
  DiagnosticProductContext,
  ProductDiagnosticConfig,
  DiagnosticSelectedAnswer,
  DiagnosticEvaluationResult,
  DiagnosticOption,
} from "./types";

interface ExpressProductDiagnosticProps {
  product: DiagnosticProductContext;
  config: ProductDiagnosticConfig;
  onEvaluate: (
    productId: string,
    answers: DiagnosticSelectedAnswer[]
  ) => Promise<DiagnosticEvaluationResult>;
  onProceedToOrder: (submissionId: string, result: DiagnosticEvaluationResult) => void;
  onSelectAlternative?: (alternativeProductId: string) => void;
}

export const ExpressProductDiagnostic: React.FC<ExpressProductDiagnosticProps> = ({
  product,
  config,
  onEvaluate,
  onProceedToOrder,
  onSelectAlternative,
}) => {
  const currency = product.currency || "F CFA";
  const questions = config.questions || [];

  const [started, setStarted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<DiagnosticSelectedAnswer[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [result, setResult] = useState<DiagnosticEvaluationResult | null>(null);

  if (!config.enabled || questions.length === 0) return null;

  const currentQuestion = questions[stepIndex];
  const progressPercent = result
    ? 100
    : Math.round(((stepIndex + (started ? 0.5 : 0)) / questions.length) * 100);

  const runEvaluation = async (finalAnswers: DiagnosticSelectedAnswer[]) => {
    setIsAnalyzing(true);
    setNetworkError(null);
    try {
      const [evalResult] = await Promise.all([
        onEvaluate(product.id, finalAnswers),
        new Promise((r) => setTimeout(r, 1100)),
      ]);
      setResult(evalResult);
    } catch {
      setNetworkError(
        "Connexion instable : impossible de finaliser votre diagnostic. Vos réponses ont été conservées."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectOption = async (option: DiagnosticOption) => {
    const newAnswer: DiagnosticSelectedAnswer = {
      questionId: currentQuestion.id,
      optionId: option.id,
      optionLabel: option.label,
    };

    const updatedAnswers = [
      ...answers.filter((a) => a.questionId !== currentQuestion.id),
      newAnswer,
    ];
    setAnswers(updatedAnswers);

    if (stepIndex < questions.length - 1) {
      setStepIndex(stepIndex + 1);
      return;
    }

    await runEvaluation(updatedAnswers);
  };

  const handleReset = () => {
    setAnswers([]);
    setStepIndex(0);
    setResult(null);
    setNetworkError(null);
    setStarted(true);
  };

  const formatMoney = (val: number) =>
    `${new Intl.NumberFormat("fr-FR").format(Math.round(val))} ${currency}`;

  return (
    <section
      aria-label="Diagnostic express du produit"
      className="relative overflow-hidden rounded-3xl border border-white bg-gradient-to-br from-[#F7F8FC] via-white to-[#EFF4FF] p-5 sm:p-6 shadow-[0_18px_45px_-15px_rgba(30,64,175,0.18)] ring-1 ring-blue-900/5"
    >
      <style>{`
        @keyframes diagFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .diag-step-enter {
          animation: diagFadeIn 0.3s ease-out both;
        }
        @media (prefers-reduced-motion: reduce) {
          .diag-step-enter { animation: none; }
        }
      `}</style>

      {/* Reflet supérieur Bleu Royal */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
        style={{
          background: "linear-gradient(90deg, #1E3A8A, #2563EB, #60A5FA)",
        }}
      />

      {/* Barre de progression fine */}
      {started && !result && (
        <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-blue-100/80">
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${progressPercent}%`,
              background: "linear-gradient(90deg, #1E3A8A, #2563EB)",
            }}
          />
        </div>
      )}

      {/* ================= ÉTAT 0 : CARTE D'INVITATION SOBRE ================= */}
      {!started && !result && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 diag-step-enter">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1E40AF]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
              <UserCheck className="h-3.5 w-3.5 text-[#2563EB]" />
              Conseiller Express
            </span>
            <h3 className="text-base sm:text-lg font-extrabold text-[#0F2460]">
              {config.headline}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {config.subheadline}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setStarted(true)}
            className="shrink-0 rounded-2xl px-5 py-3.5 text-xs sm:text-sm font-bold text-white shadow-[0_12px_25px_-6px_rgba(29,78,216,0.45)] transition-all hover:brightness-110 active:scale-[0.98] flex items-center justify-center gap-2"
            style={{
              background: "linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 55%, #2563EB 100%)",
            }}
          >
            <ClipboardCheck className="h-4 w-4 text-blue-200" />
            Faire le test ({questions.length} questions)
          </button>
        </div>
      )}

      {/* ================= ÉTAT 1 : QUESTIONNAIRE RAPIDE AU POUCE ================= */}
      {started && !isAnalyzing && !result && !networkError && currentQuestion && (
        <div key={currentQuestion.id} className="space-y-4 diag-step-enter">
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => (stepIndex > 0 ? setStepIndex(stepIndex - 1) : setStarted(false))}
              className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-[#1E3A8A] transition"
            >
              <ChevronLeft className="h-4 w-4" />
              Retour
            </button>
            <span className="font-bold text-[#1D4ED8]">
              Question {stepIndex + 1} / {questions.length}
            </span>
          </div>

          <div>
            <h4 className="text-base sm:text-lg font-extrabold text-[#0F2460]">
              {currentQuestion.question}
            </h4>
            {currentQuestion.helperText && (
              <p className="text-xs text-slate-500 mt-1">{currentQuestion.helperText}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {currentQuestion.options.map((opt) => {
              const isSelected = answers.some((a) => a.optionId === opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectOption(opt)}
                  className={`w-full min-h-[52px] text-left rounded-2xl px-4 py-3 border transition-all flex items-center justify-between gap-3 active:scale-[0.99] ${
                    isSelected
                      ? "bg-blue-50/90 border-[#2563EB] ring-2 ring-[#2563EB]/20"
                      : "bg-white/95 hover:bg-blue-50/40 border-blue-100 hover:border-[#2563EB]/50 shadow-sm"
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-[#0F2460]">{opt.label}</p>
                    {opt.sublabel && (
                      <p className="text-xs text-slate-500 mt-0.5">{opt.sublabel}</p>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#2563EB] shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= ÉTAT ERREUR RÉSEAU (SANS PERDRE LES RÉPONSES) ================= */}
      {networkError && !isAnalyzing && !result && (
        <div className="py-5 text-center space-y-3 diag-step-enter">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
            <WifiOff className="h-5 w-5" />
          </div>
          <p className="text-sm font-bold text-[#0F2460]">{networkError}</p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => runEvaluation(answers)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] px-4 py-2.5 text-xs font-bold text-white shadow-md hover:brightness-110 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Réessayer l&apos;analyse
            </button>
            <button
              type="button"
              onClick={() => setNetworkError(null)}
              className="rounded-xl bg-white border border-blue-100 px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:text-[#0F2460]"
            >
              Modifier mes réponses
            </button>
          </div>
        </div>
      )}

      {/* ================= ÉTAT 2 : ANALYSE HUMAINE ================= */}
      {isAnalyzing && (
        <div className="py-8 text-center space-y-3 diag-step-enter">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1E40AF]/10 text-[#1D4ED8]">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
          <p className="text-sm font-extrabold text-[#0F2460]">
            Analyse de votre profil en cours...
          </p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Nous vérifions la compatibilité de <strong>{product.name}</strong> avec vos réponses.
          </p>
        </div>
      )}

      {/* ================= ÉTAT 3 : VERDICT PERSONNALISÉ ================= */}
      {result && (
        <div className="space-y-4 diag-step-enter">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {result.verdict === "highly_compatible" && (
                <div className="rounded-2xl bg-emerald-100 p-2.5 text-emerald-700 shrink-0">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
              )}
              {result.verdict === "compatible_with_caution" && (
                <div className="rounded-2xl bg-amber-100 p-2.5 text-amber-700 shrink-0">
                  <AlertTriangle className="h-6 w-6" />
                </div>
              )}
              {result.verdict === "not_recommended" && (
                <div className="rounded-2xl bg-rose-100 p-2.5 text-rose-700 shrink-0">
                  <XCircle className="h-6 w-6" />
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      result.verdict === "highly_compatible"
                        ? "bg-emerald-100 text-emerald-800"
                        : result.verdict === "compatible_with_caution"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    Compatibilité : {result.score}%
                  </span>
                </div>
                <h4 className="mt-1 text-base sm:text-lg font-extrabold text-[#0F2460]">
                  {result.title}
                </h4>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              title="Refaire le diagnostic"
              aria-label="Refaire le diagnostic"
              className="rounded-xl bg-white hover:bg-blue-50 p-2 text-slate-500 hover:text-[#1D4ED8] border border-blue-100 transition shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {/* Synthèse personnalisée reprenant les réponses exactes */}
          <div className="rounded-2xl bg-white/95 border border-blue-100/90 p-4 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {result.selectedLabels.map((lbl, idx) => (
                <span
                  key={`${lbl}_${idx}`}
                  className="rounded-lg bg-[#F7F8FC] border border-blue-100 px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A]"
                >
                  {lbl}
                </span>
              ))}
            </div>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{result.summary}</p>
          </div>

          {/* Action selon le verdict */}
          {result.verdict !== "not_recommended" ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                Diagnostic validé pour <strong>{product.name}</strong>
              </p>
              <button
                type="button"
                onClick={() => onProceedToOrder(result.submissionId, result)}
                className="rounded-2xl px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-[0_12px_25px_-6px_rgba(29,78,216,0.45)] transition hover:brightness-110 flex items-center justify-center gap-2"
                style={{
                  background: "linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)",
                }}
              >
                Commander en confiance ({formatMoney(product.price)})
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            result.alternativeProduct && (
              <div className="rounded-2xl bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] p-4 text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {result.alternativeProduct.imageUrl && (
                    <img
                      src={result.alternativeProduct.imageUrl}
                      alt={result.alternativeProduct.name}
                      className="h-12 w-12 rounded-xl object-cover ring-2 ring-white/80 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
                      Alternative recommandée pour vous
                    </p>
                    <p className="text-sm font-extrabold truncate">
                      {result.alternativeProduct.name}
                    </p>
                    {result.alternativeProduct.price && (
                      <p className="text-xs text-blue-100">
                        {formatMoney(result.alternativeProduct.price)}
                      </p>
                    )}
                  </div>
                </div>

                {onSelectAlternative && (
                  <button
                    type="button"
                    onClick={() => onSelectAlternative(result.alternativeProduct!.id)}
                    className="shrink-0 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-[#1E3A8A] shadow hover:bg-blue-50 transition"
                  >
                    Voir ce produit
                  </button>
                )}
              </div>
            )
          )}
        </div>
      )}
    </section>
  );
};

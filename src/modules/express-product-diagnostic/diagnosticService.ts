import {
  DiagnosticSelectedAnswer,
  DiagnosticEvaluationResult,
  ProductDiagnosticConfig,
} from "./types";

const DIAG_VISITOR_KEY = "nanasore_diag_visitor_key";

export function getDiagnosticVisitorKey(userId?: string): string {
  if (userId) return `user_${userId}`;
  if (typeof window === "undefined") return "anon_ssr";
  let key = window.localStorage.getItem(DIAG_VISITOR_KEY);
  if (!key) {
    key = `diag_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    window.localStorage.setItem(DIAG_VISITOR_KEY, key);
  }
  return key;
}

export function createSupabaseDiagnosticService(supabaseClient: any, userId?: string) {
  return {
    async evaluateDiagnostic(
      productId: string,
      answers: DiagnosticSelectedAnswer[]
    ): Promise<DiagnosticEvaluationResult> {
      const visitorKey = getDiagnosticVisitorKey(userId);
      // Envoyer uniquement les identifiants (le serveur recalcule score & drapeaux depuis la BDD)
      const safePayload = answers.map((a) => ({
        questionId: a.questionId,
        optionId: a.optionId,
      }));

      const { data, error } = await supabaseClient.rpc("evaluate_product_diagnostic", {
        p_product_id: productId,
        p_visitor_key: visitorKey,
        p_answers: safePayload,
      });

      if (error || !data || data?.error) {
        throw new Error(error?.message || data?.error || "Erreur d'évaluation du diagnostic.");
      }

      return data as DiagnosticEvaluationResult;
    },

    async markConverted(submissionId: string): Promise<void> {
      const { error } = await supabaseClient.rpc("mark_diagnostic_converted", {
        p_submission_id: submissionId,
      });
      if (error) {
        throw new Error(error.message);
      }
    },

    async saveMerchantConfig(
      merchantId: string,
      config: ProductDiagnosticConfig
    ): Promise<void> {
      const { error } = await supabaseClient.from("product_diagnostic_configs").upsert({
        product_id: config.productId,
        merchant_id: merchantId,
        enabled: config.enabled,
        category_type: config.categoryType,
        headline: config.headline,
        subheadline: config.subheadline,
        questions: config.questions,
        high_match_title: config.highMatchTitle,
        high_match_advice: config.highMatchAdvice,
        caution_match_title: config.cautionMatchTitle,
        caution_match_advice: config.cautionMatchAdvice,
        low_match_title: config.lowMatchTitle,
        low_match_advice: config.lowMatchAdvice,
        alternative_product_id: config.alternativeProduct?.id || null,
        alternative_product_name: config.alternativeProduct?.name || null,
        alternative_product_image: config.alternativeProduct?.imageUrl || null,
        alternative_product_price: config.alternativeProduct?.price || null,
      });

      if (error) {
        throw new Error(error.message || "Impossible d'enregistrer le diagnostic.");
      }
    },
  };
}

/**
 * Évaluateur local (pour aperçu vendeur ou démonstration hors ligne).
 * Relit uniquement la configuration locale à partir des optionId.
 */
export function createLocalDiagnosticEvaluator(config: ProductDiagnosticConfig) {
  return async (
    _productId: string,
    answers: DiagnosticSelectedAnswer[]
  ): Promise<DiagnosticEvaluationResult> => {
    let score = 50;
    let hasIncompatible = false;
    let cautionCount = 0;
    const labels: string[] = [];

    for (const q of config.questions) {
      const chosen = answers.find((a) => a.questionId === q.id);
      if (!chosen) continue;
      const opt = q.options.find((o) => o.id === chosen.optionId);
      if (!opt) continue;

      score += opt.scoreDelta;
      labels.push(opt.label);
      if (opt.flag === "incompatible") hasIncompatible = true;
      if (opt.flag === "caution") cautionCount += 1;
    }

    score = Math.max(15, Math.min(99, score));

    if (hasIncompatible || score < 45) {
      const capped = Math.min(score, 42);
      return {
        submissionId: `demo_sub_${Date.now()}`,
        verdict: "not_recommended",
        score: capped,
        title: config.lowMatchTitle,
        summary: `Selon votre profil (${labels.join(" • ")}) : ${config.lowMatchAdvice}`,
        selectedLabels: labels,
        alternativeProduct: config.alternativeProduct || null,
      };
    }

    if (cautionCount > 0 || score < 75) {
      return {
        submissionId: `demo_sub_${Date.now()}`,
        verdict: "compatible_with_caution",
        score,
        title: config.cautionMatchTitle,
        summary: `Selon votre profil (${labels.join(" • ")}) : ${config.cautionMatchAdvice}`,
        selectedLabels: labels,
      };
    }

    return {
      submissionId: `demo_sub_${Date.now()}`,
      verdict: "highly_compatible",
      score,
      title: config.highMatchTitle,
      summary: `Selon votre profil (${labels.join(" • ")}) : ${config.highMatchAdvice}`,
      selectedLabels: labels,
    };
  };
}

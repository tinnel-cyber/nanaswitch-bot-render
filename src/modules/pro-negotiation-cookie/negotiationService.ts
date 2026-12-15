import {
  MerchantNegotiationConfig,
  NegotiationEvaluationResult,
  NegotiationStatusResult,
} from "./types";

const VISITOR_STORAGE_KEY = "nanasore_neg_visitor_key";

export function getOrCreateVisitorKey(userId?: string): string {
  if (userId) return `user_${userId}`;
  if (typeof window === "undefined") return "anon_ssr";
  let existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
  if (!existing) {
    existing = `anon_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, existing);
  }
  return existing;
}

/**
 * Connecteur production complet pour Supabase RPC.
 * Le prix minimum secret n'est jamais exposé côté client.
 */
export function createSupabaseNegotiationService(
  supabaseClient: any,
  userId?: string
) {
  return {
    async getStatus(productId: string): Promise<NegotiationStatusResult> {
      const visitorKey = getOrCreateVisitorKey(userId);
      const { data, error } = await supabaseClient.rpc("get_negotiation_status", {
        p_product_id: productId,
        p_visitor_key: visitorKey,
      });

      if (error || !data) {
        throw new Error(error?.message || "Impossible de synchroniser le statut.");
      }
      return data as NegotiationStatusResult;
    },

    async evaluateOffer(
      productId: string,
      offeredPrice: number
    ): Promise<NegotiationEvaluationResult> {
      const visitorKey = getOrCreateVisitorKey(userId);
      const { data, error } = await supabaseClient.rpc("evaluate_negotiation_offer", {
        p_product_id: productId,
        p_visitor_key: visitorKey,
        p_offered_price: offeredPrice,
      });

      if (error || !data) {
        throw new Error(error?.message || "Erreur réseau lors de la vérification.");
      }
      return data as NegotiationEvaluationResult;
    },

    async saveMerchantSettings(
      merchantId: string,
      config: MerchantNegotiationConfig
    ): Promise<void> {
      const { error } = await supabaseClient
        .from("product_negotiation_settings")
        .upsert({
          product_id: config.productId,
          merchant_id: merchantId,
          enabled: config.enabled,
          displayed_price: config.displayedPrice,
          min_secret_price: config.minSecretPrice,
          max_attempts: config.maxAttempts,
          offer_expiry_minutes: config.offerExpiryMinutes,
          cooldown_hours: config.cooldownHours,
        });

      if (error) {
        throw new Error(error.message || "Impossible d'enregistrer les réglages.");
      }
    },
  };
}

/**
 * Mode démo local pour tester l'interface sans backend connecté.
 * NE PAS UTILISER en production avec un vrai prix plancher.
 */
export function createLocalDemoNegotiationService(
  displayedPrice: number,
  demoMinPrice: number,
  maxAttempts = 3,
  expiryMinutes = 15
) {
  let attempts = 0;

  return {
    async getStatus(): Promise<NegotiationStatusResult> {
      return {
        enabled: true,
        status: "active",
        remainingAttempts: Math.max(maxAttempts - attempts, 0),
        maxAttempts,
        offerExpiryMinutes: expiryMinutes,
      };
    },

    async evaluateOffer(
      _productId: string,
      offeredPrice: number
    ): Promise<NegotiationEvaluationResult> {
      if (offeredPrice <= 0 || offeredPrice >= displayedPrice) {
        return {
          decision: "invalid",
          remainingAttempts: Math.max(maxAttempts - attempts, 0),
          message: "Veuillez proposer un montant inférieur au prix affiché.",
        };
      }

      attempts += 1;

      if (offeredPrice >= demoMinPrice) {
        const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString();
        return {
          decision: "accepted",
          acceptedPrice: offeredPrice,
          offerExpiresAt: expiresAt,
          checkoutToken: `demo_tok_${Date.now()}`,
          remainingAttempts: Math.max(maxAttempts - attempts, 0),
          message: `Offre acceptée ! Vous disposez de ${expiryMinutes} minutes pour commander à ce tarif.`,
        };
      }

      if (attempts >= maxAttempts) {
        const lockedUntil = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        return {
          decision: "locked",
          lockedUntil,
          remainingAttempts: 0,
          message: "Cette offre reste en dessous du seuil de la boutique. Prochaine négociation disponible demain.",
        };
      }

      const gap = (demoMinPrice - offeredPrice) / demoMinPrice;
      if (gap <= 0.12) {
        return {
          decision: "almost_there",
          remainingAttempts: maxAttempts - attempts,
          message: "On y est presque ! Montez légèrement votre proposition pour obtenir l'accord du vendeur.",
        };
      }

      return {
        decision: "too_low",
        remainingAttempts: maxAttempts - attempts,
        message: "Votre proposition est un peu trop basse pour la boutique. Essayez de monter un peu.",
      };
    },
  };
}

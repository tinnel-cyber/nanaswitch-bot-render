export interface NegotiationProduct {
  id: string;
  name: string;
  imageUrl: string;
  displayedPrice: number;
  currency?: string; // ex: "F CFA"
  merchantName?: string;
}

export type NegotiationDecision =
  | "too_low"
  | "almost_there"
  | "accepted"
  | "locked"
  | "invalid"
  | "disabled";

export interface NegotiationStatusResult {
  enabled: boolean;
  status: "active" | "accepted" | "expired" | "locked" | "ordered" | "disabled";
  remainingAttempts?: number;
  maxAttempts?: number;
  offerExpiryMinutes?: number;
  acceptedPrice?: number;
  offerExpiresAt?: string;
  lockedUntil?: string;
  checkoutToken?: string;
  message?: string;
}

export interface NegotiationEvaluationResult {
  decision: NegotiationDecision;
  message: string;
  remainingAttempts?: number;
  acceptedPrice?: number;
  offerExpiresAt?: string; // ISO string
  lockedUntil?: string;    // ISO string
  checkoutToken?: string;
}

export interface MerchantNegotiationConfig {
  productId: string;
  enabled: boolean;
  displayedPrice: number;
  minSecretPrice: number;
  maxAttempts: number;
  offerExpiryMinutes: number;
  cooldownHours: number;
}

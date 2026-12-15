import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Sparkles,
  Clock,
  CheckCircle2,
  AlertCircle,
  Lock,
  ArrowRight,
  Loader2,
  Tag,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import {
  NegotiationProduct,
  NegotiationEvaluationResult,
  NegotiationStatusResult,
} from "./types";

interface ProNegotiationCookieProps {
  product: NegotiationProduct;
  /** Temps minimal sur la fiche (secondes) avant d'activer l'intention de sortie (défaut : 8 s) */
  minDwellForExitSeconds?: number;
  /** Délai d'ouverture douce automatique si le client hésite encore (défaut : 25 s) */
  autoOpenDelaySeconds?: number;
  /** Nombre max de propositions affichées par défaut (défaut : 3) */
  maxAttempts?: number;
  /** Durée du compteur en minutes après acceptation (défaut : 15) */
  offerExpiryMinutes?: number;
  /** Décalage vertical mobile pour ne jamais masquer la barre WhatsApp / Acheter (défaut : "bottom-36 sm:bottom-6") */
  bottomOffsetClass?: string;
  /** Synchronisation initiale depuis Supabase RPC (`get_negotiation_status`) */
  onLoadStatus?: (productId: string) => Promise<NegotiationStatusResult>;
  /** Fonction d'évaluation sécurisée (`evaluate_negotiation_offer`) */
  onEvaluateOffer: (
    productId: string,
    offeredPrice: number
  ) => Promise<NegotiationEvaluationResult>;
  /** Appelé quand le client clique sur « Commander maintenant » */
  onOrderAcceptedOffer: (acceptedPrice: number, checkoutToken?: string) => void;
}

const STORAGE_PREFIX = "pro_neg_state_v2_";

interface PersistedState {
  dismissedAt?: number;
  lockedUntil?: string;
  acceptedPrice?: number;
  offerExpiresAt?: string;
  checkoutToken?: string;
}

export const ProNegotiationCookie: React.FC<ProNegotiationCookieProps> = ({
  product,
  minDwellForExitSeconds = 8,
  autoOpenDelaySeconds = 25,
  maxAttempts = 3,
  offerExpiryMinutes = 15,
  bottomOffsetClass = "bottom-36 sm:bottom-6",
  onLoadStatus,
  onEvaluateOffer,
  onOrderAcceptedOffer,
}) => {
  const currency = product.currency || "F CFA";
  const storageKey = `${STORAGE_PREFIX}${product.id}`;

  const [isEnabled, setIsEnabled] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [hasAutoOpened, setHasAutoOpened] = useState(false);
  const [offerInput, setOfferInput] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [remainingAttempts, setRemainingAttempts] = useState(maxAttempts);
  const [effectiveExpiryMinutes, setEffectiveExpiryMinutes] = useState(offerExpiryMinutes);

  const [feedback, setFeedback] = useState<{
    type: "idle" | "too_low" | "almost_there" | "accepted" | "locked" | "invalid";
    message: string;
  }>({ type: "idle", message: "" });

  const [acceptedPrice, setAcceptedPrice] = useState<number | null>(null);
  const [offerExpiresAt, setOfferExpiresAt] = useState<string | null>(null);
  const [checkoutToken, setCheckoutToken] = useState<string | undefined>(undefined);
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const lastScrollY = useRef<number>(0);
  const exitIntentReady = useRef<boolean>(false);

  const formatMoney = (val: number) =>
    `${new Intl.NumberFormat("fr-FR").format(Math.round(val))} ${currency}`;

  const saveLocalState = (next: PersistedState) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore private browsing quota errors
    }
  };

  // 1. Charger l'état local puis synchroniser avec Supabase si disponible
  useEffect(() => {
    let cancelled = false;

    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const saved: PersistedState = JSON.parse(raw);
          const now = Date.now();

          if (saved.lockedUntil && new Date(saved.lockedUntil).getTime() > now) {
            setLockedUntil(saved.lockedUntil);
            setFeedback({
              type: "locked",
              message:
                "Session de négociation terminée. Prochaine négociation disponible demain.",
            });
          } else if (saved.acceptedPrice && saved.offerExpiresAt) {
            const exp = new Date(saved.offerExpiresAt).getTime();
            if (exp > now) {
              setAcceptedPrice(saved.acceptedPrice);
              setOfferExpiresAt(saved.offerExpiresAt);
              setCheckoutToken(saved.checkoutToken);
              setFeedback({
                type: "accepted",
                message:
                  "Votre tarif négocié est actif. Finalisez votre commande avant la fin du compteur.",
              });
            } else {
              const nextLock = new Date(now + 24 * 60 * 60 * 1000).toISOString();
              setLockedUntil(nextLock);
              saveLocalState({ lockedUntil: nextLock });
            }
          }
        }
      } catch {
        // Ignore parse errors
      }
    }

    if (onLoadStatus) {
      onLoadStatus(product.id)
        .then((remote) => {
          if (cancelled || !remote) return;
          if (!remote.enabled || remote.status === "disabled") {
            setIsEnabled(false);
            return;
          }
          if (typeof remote.remainingAttempts === "number") {
            setRemainingAttempts(remote.remainingAttempts);
          }
          if (typeof remote.offerExpiryMinutes === "number") {
            setEffectiveExpiryMinutes(remote.offerExpiryMinutes);
          }
          if (remote.status === "locked" && remote.lockedUntil) {
            setLockedUntil(remote.lockedUntil);
            setAcceptedPrice(null);
            setOfferExpiresAt(null);
            setFeedback({
              type: "locked",
              message:
                remote.message ||
                "Votre session de négociation est terminée. Revenez demain.",
            });
            saveLocalState({ lockedUntil: remote.lockedUntil });
          } else if (
            remote.status === "accepted" &&
            remote.acceptedPrice &&
            remote.offerExpiresAt
          ) {
            setAcceptedPrice(remote.acceptedPrice);
            setOfferExpiresAt(remote.offerExpiresAt);
            setCheckoutToken(remote.checkoutToken);
            setLockedUntil(null);
            setFeedback({
              type: "accepted",
              message:
                remote.message ||
                "Votre tarif négocié est actif. Finalisez votre commande avant la fin du compteur.",
            });
            saveLocalState({
              acceptedPrice: remote.acceptedPrice,
              offerExpiresAt: remote.offerExpiresAt,
              checkoutToken: remote.checkoutToken,
            });
          } else if (remote.status === "active") {
            setLockedUntil(null);
          }
        })
        .catch(() => {
          // Mode dégradé silencieux : l'état local prend le relais si hors ligne
        });
    }

    return () => {
      cancelled = true;
    };
  }, [product.id, storageKey, onLoadStatus]);

  // 2. Déclencheurs comportementaux dissociés (intention de sortie dès 8 s + ouverture douce à 25 s)
  useEffect(() => {
    if (!isEnabled || hasAutoOpened || isOpen) return;

    const wasDismissedRecently = (): boolean => {
      if (typeof window === "undefined") return false;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) return false;
        const saved: PersistedState = JSON.parse(raw);
        return Boolean(
          saved.dismissedAt && Date.now() - saved.dismissedAt < 24 * 60 * 60 * 1000
        );
      } catch {
        return false;
      }
    };

    const triggerOnce = () => {
      if (wasDismissedRecently()) return;
      setIsOpen(true);
      setHasAutoOpened(true);
    };

    const dwellTimer = setTimeout(() => {
      exitIntentReady.current = true;
    }, minDwellForExitSeconds * 1000);

    const autoTimer = setTimeout(() => {
      triggerOnce();
    }, autoOpenDelaySeconds * 1000);

    const handleScroll = () => {
      const currentY = window.scrollY;
      if (exitIntentReady.current && lastScrollY.current - currentY > 130) {
        triggerOnce();
      }
      lastScrollY.current = currentY;
    };

    const handleMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 8 && exitIntentReady.current) {
        triggerOnce();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      clearTimeout(dwellTimer);
      clearTimeout(autoTimer);
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [
    isEnabled,
    minDwellForExitSeconds,
    autoOpenDelaySeconds,
    hasAutoOpened,
    isOpen,
    storageKey,
  ]);

  // Fermer avec la touche Échap
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  // 3. Compteur en temps réel après accord
  useEffect(() => {
    if (!offerExpiresAt || !acceptedPrice) return;

    const updateTimer = () => {
      const diffSec = Math.max(
        0,
        Math.floor((new Date(offerExpiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diffSec);

      if (diffSec === 0) {
        const nextLock = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        setAcceptedPrice(null);
        setOfferExpiresAt(null);
        setLockedUntil(nextLock);
        setFeedback({
          type: "locked",
          message:
            "Le délai est écoulé : cette offre a expiré. Vous pourrez négocier à nouveau demain.",
        });
        saveLocalState({ lockedUntil: nextLock });
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [offerExpiresAt, acceptedPrice, storageKey]);

  const handleDismiss = () => {
    setIsOpen(false);
    try {
      const raw = window.localStorage.getItem(storageKey);
      const saved: PersistedState = raw ? JSON.parse(raw) : {};
      saveLocalState({ ...saved, dismissedAt: Date.now() });
    } catch {}
  };

  const submitOfferValue = async (numericOffer: number) => {
    setIsAnalyzing(true);
    setNetworkError(null);
    setFeedback({ type: "idle", message: "" });

    try {
      // Micro-délai humain (1,1 s) pour une vérification naturelle et crédible
      const [res] = await Promise.all([
        onEvaluateOffer(product.id, numericOffer),
        new Promise((resolve) => setTimeout(resolve, 1100)),
      ]);

      if (typeof res.remainingAttempts === "number") {
        setRemainingAttempts(res.remainingAttempts);
      }

      if (res.decision === "accepted" && res.acceptedPrice && res.offerExpiresAt) {
        setAcceptedPrice(res.acceptedPrice);
        setOfferExpiresAt(res.offerExpiresAt);
        setCheckoutToken(res.checkoutToken);
        setFeedback({ type: "accepted", message: res.message });
        saveLocalState({
          acceptedPrice: res.acceptedPrice,
          offerExpiresAt: res.offerExpiresAt,
          checkoutToken: res.checkoutToken,
        });
      } else if (res.decision === "locked") {
        const lockDate =
          res.lockedUntil || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        setLockedUntil(lockDate);
        setFeedback({ type: "locked", message: res.message });
        saveLocalState({ lockedUntil: lockDate });
      } else if (res.decision === "disabled") {
        setIsEnabled(false);
        setIsOpen(false);
      } else {
        setFeedback({ type: res.decision, message: res.message });
      }
    } catch {
      setNetworkError(
        "Connexion instable : impossible de vérifier votre proposition. Vérifiez votre réseau et réessayez."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = offerInput.replace(/[\s,.]+/g, "");
    const numericOffer = Number(cleaned);
    if (!numericOffer || isNaN(numericOffer) || numericOffer <= 0) {
      setFeedback({ type: "invalid", message: "Veuillez saisir un montant valide." });
      return;
    }
    if (numericOffer >= product.displayedPrice) {
      setFeedback({
        type: "invalid",
        message: "Proposez un tarif inférieur au prix affiché.",
      });
      return;
    }
    await submitOfferValue(numericOffer);
  };

  if (!isEnabled) return null;

  const totalTimerSeconds = effectiveExpiryMinutes * 60;
  const countdownRatio =
    acceptedPrice && totalTimerSeconds > 0
      ? Math.max(0, Math.min(1, secondsLeft / totalTimerSeconds))
      : 1;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <>
      {/* Animations CSS universelles (compatible Android WebView, iOS Safari & Desktop) */}
      <style>{`
        @keyframes negOrbitSpin {
          0% { transform: translate(-50%, -50%) rotate(0deg); }
          100% { transform: translate(-50%, -50%) rotate(360deg); }
        }
        @keyframes negCookieSlideUp {
          from { opacity: 0; transform: translateY(24px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .neg-cookie-enter {
          animation: negCookieSlideUp 0.42s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .neg-orbit-beam {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 220%;
          aspect-ratio: 1 / 1;
          background: conic-gradient(
            from 0deg,
            rgba(30, 58, 138, 0.14) 0deg,
            rgba(37, 99, 235, 0.95) 45deg,
            rgba(255, 255, 255, 1) 72deg,
            rgba(96, 165, 250, 0.92) 105deg,
            rgba(30, 58, 138, 0.10) 175deg,
            rgba(37, 99, 235, 0.85) 245deg,
            rgba(247, 248, 252, 0.98) 275deg,
            rgba(30, 58, 138, 0.14) 360deg
          );
          animation: negOrbitSpin 4.2s linear infinite;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .neg-orbit-beam { animation: none; }
          .neg-cookie-enter { animation: none; }
        }
      `}</style>

      {/* Bouton flottant discret (placé au-dessus des barres d'achat mobiles) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className={`fixed right-4 ${bottomOffsetClass} z-40 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold text-white shadow-[0_12px_28px_-6px_rgba(30,64,175,0.55)] border border-white/45 backdrop-blur-md transition-all hover:scale-105 active:scale-95`}
          style={{
            background: "linear-gradient(135deg, rgba(30,58,138,0.95), rgba(37,99,235,0.95))",
          }}
        >
          <Tag className="h-3.5 w-3.5 text-blue-200" />
          {acceptedPrice
            ? `Offre active (${mins}:${secs})`
            : lockedUntil
            ? "Négociation demain"
            : "Proposer un prix"}
        </button>
      )}

      {/* Voile léger d'arrière-plan lorsque le cookie est ouvert */}
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={handleDismiss}
          className="fixed inset-0 z-40 bg-[#0B1D51]/25 backdrop-blur-[2px] sm:bg-transparent sm:backdrop-blur-none transition-opacity"
        />
      )}

      {/* COOKIE / TIROIR TRANSPARENT PREMIUM AVEC BORDURE TIMELINE ANIMÉE */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Négociation directe du prix"
          className="fixed bottom-4 inset-x-3 sm:left-auto sm:right-6 sm:bottom-6 z-50 sm:w-[420px] neg-cookie-enter"
        >
          {/* Coque externe : masque la rotation lumineuse en une bordure timeline fine et parfaitement arrondie */}
          <div className="relative overflow-hidden rounded-[26px] p-[2.5px] shadow-[0_24px_60px_-14px_rgba(15,36,96,0.45)]">
            <div aria-hidden="true" className="neg-orbit-beam" />

            {/* Intérieur du cookie : VERRE DÉPOLI TRANSPARENT BLANC CASSÉ + BLEU ROYAL (haute lisibilité) */}
            <div
              className="relative overflow-hidden rounded-[23.5px] p-4 sm:p-5 backdrop-blur-2xl border border-white/75"
              style={{
                background:
                  "linear-gradient(145deg, rgba(247, 248, 252, 0.86) 0%, rgba(255, 255, 255, 0.80) 55%, rgba(239, 246, 255, 0.84) 100%)",
              }}
            >
              {/* Halo doux Bleu Royal */}
              <div className="pointer-events-none absolute -top-16 -right-16 h-36 w-36 rounded-full bg-[#2563EB]/18 blur-2xl" />

              {/* Timeline de progression du compteur quand l'offre est acceptée */}
              {acceptedPrice && (
                <div className="absolute inset-x-0 top-0 h-1.5 bg-[#1E3A8A]/12 overflow-hidden">
                  <div
                    className="h-full transition-all duration-1000 ease-linear"
                    style={{
                      width: `${countdownRatio * 100}%`,
                      background: "linear-gradient(90deg, #1E3A8A, #2563EB, #60A5FA)",
                    }}
                  />
                </div>
              )}

              {/* En-tête produit */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-14 w-14 rounded-2xl object-cover ring-2 ring-white shadow-md shrink-0 bg-white"
                  />
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#1E40AF]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1E3A8A] border border-[#2563EB]/20">
                      <Sparkles className="h-3 w-3 text-[#2563EB]" />
                      Négociation directe
                    </span>
                    <h3 className="mt-1 text-sm font-extrabold text-[#0F2460] truncate">
                      {product.name}
                    </h3>
                    <p className="text-xs text-slate-700 font-semibold">
                      Prix affiché :{" "}
                      <span
                        className={
                          acceptedPrice ? "line-through text-slate-400" : "text-[#1D4ED8]"
                        }
                      >
                        {formatMoney(product.displayedPrice)}
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Fermer la négociation"
                  className="rounded-full bg-white/85 hover:bg-white p-1.5 text-slate-500 hover:text-[#0F2460] border border-white shadow-sm transition shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* CORPS SELON L'ÉTAT */}
              <div className="mt-4">
                {lockedUntil ? (
                  /* ÉTAT 1 : VERROUILLÉ JUSQU'À DEMAIN */
                  <div className="rounded-2xl bg-white/80 backdrop-blur-md border border-white p-3.5 text-center space-y-1.5">
                    <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#1E3A8A]/10 text-[#1E3A8A]">
                      <Lock className="h-4 w-4" />
                    </div>
                    <p className="text-xs font-bold text-[#0F2460]">
                      Négociation fermée pour aujourd&apos;hui
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {feedback.message ||
                        "L'offre a expiré ou vos tentatives sont épuisées. Revenez demain pour proposer un nouveau prix."}
                    </p>
                  </div>
                ) : acceptedPrice ? (
                  /* ÉTAT 2 : OFFRE ACCEPTÉE + COMPTEUR ACTIF */
                  <div className="space-y-3">
                    <div className="rounded-2xl bg-white/85 backdrop-blur-md border border-[#2563EB]/25 p-3.5 flex items-center justify-between gap-3 shadow-sm">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Offre acceptée !
                        </p>
                        <p className="text-lg font-extrabold text-[#0F2460] mt-0.5">
                          {formatMoney(acceptedPrice)}
                        </p>
                      </div>

                      <div className="rounded-xl bg-[#0F2460] px-3 py-2 text-center text-white shadow-md">
                        <p className="text-[9px] uppercase tracking-wider text-blue-200 flex items-center justify-center gap-1">
                          <Clock className="h-2.5 w-2.5" />
                          Expire dans
                        </p>
                        <p className="text-base font-extrabold tabular-nums">
                          {mins}:{secs}
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-700 leading-snug text-center">
                      Commandez avant la fin du compteur. Si l&apos;offre expire, la négociation sera bloquée jusqu&apos;à demain.
                    </p>

                    <button
                      type="button"
                      onClick={() => onOrderAcceptedOffer(acceptedPrice, checkoutToken)}
                      className="w-full rounded-xl py-3 px-4 text-xs sm:text-sm font-bold text-white shadow-[0_12px_25px_-6px_rgba(29,78,216,0.55)] transition-all hover:brightness-110 active:scale-[0.98] flex items-center justify-center gap-2"
                      style={{
                        background:
                          "linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 55%, #2563EB 100%)",
                      }}
                    >
                      Commander maintenant à {formatMoney(acceptedPrice)}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  /* ÉTAT 3 : PROPOSITION DE PRIX */
                  <form onSubmit={handleSubmitOffer} className="space-y-3">
                    <p className="text-xs text-slate-800 leading-relaxed">
                      Ce produit vous intéresse ?{" "}
                      <strong className="text-[#0F2460]">Proposez votre prix</strong> au vendeur (
                      {remainingAttempts} essai{remainingAttempts > 1 ? "s" : ""} restant
                      {remainingAttempts > 1 ? "s" : ""}).
                    </p>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={product.displayedPrice - 1}
                        disabled={isAnalyzing}
                        placeholder={`Votre prix en ${currency}`}
                        value={offerInput}
                        onChange={(e) => setOfferInput(e.target.value)}
                        className="flex-1 min-w-0 rounded-xl bg-white/90 border border-blue-200/80 focus:border-[#2563EB] focus:bg-white px-3.5 py-2.5 text-sm font-bold text-[#0F2460] placeholder:text-slate-400 placeholder:font-normal outline-none shadow-sm transition"
                      />

                      <button
                        type="submit"
                        disabled={isAnalyzing || !offerInput}
                        className="shrink-0 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md transition-all hover:brightness-110 active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
                        style={{
                          background: "linear-gradient(135deg, #1E3A8A, #2563EB)",
                        }}
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Analyse...
                          </>
                        ) : (
                          "Proposer"
                        )}
                      </button>
                    </div>

                    {networkError && (
                      <div className="rounded-xl bg-rose-50/95 border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-900 flex items-center justify-between gap-2">
                        <span className="flex items-start gap-1.5">
                          <WifiOff className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          {networkError}
                        </span>
                        <button
                          type="submit"
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-rose-800 border border-rose-200 hover:bg-rose-100"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Réessayer
                        </button>
                      </div>
                    )}

                    {feedback.message && !networkError && (
                      <div
                        className={`rounded-xl px-3 py-2 text-[11px] font-semibold flex items-start gap-2 border ${
                          feedback.type === "almost_there"
                            ? "bg-amber-50/95 text-amber-900 border-amber-200"
                            : "bg-blue-50/95 text-[#1E3A8A] border-blue-200"
                        }`}
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>{feedback.message}</span>
                      </div>
                    )}
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

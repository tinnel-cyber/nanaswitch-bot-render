-- ============================================================================
-- SCHÉMA SQL SUPABASE : NÉGOCIATION PRO (VERSION PRODUCTION v2)
-- Sécurité :
--   - Le prix minimum (min_secret_price) ne quitte JAMAIS le serveur.
--   - Verrouillage ligne (FOR UPDATE) contre les doubles soumissions rapides.
--   - Vérification & consommation atomique du checkout_token à la commande.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION public.handle_negotiation_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. TABLE : product_negotiation_settings (Configuration secrète du commerçant)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.product_negotiation_settings (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id            TEXT NOT NULL UNIQUE,
  merchant_id           UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled               BOOLEAN NOT NULL DEFAULT TRUE,

  displayed_price       NUMERIC(12,2) NOT NULL CHECK (displayed_price > 0),
  min_secret_price      NUMERIC(12,2) NOT NULL CHECK (min_secret_price > 0),

  max_attempts          INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 5),
  offer_expiry_minutes  INTEGER NOT NULL DEFAULT 15 CHECK (offer_expiry_minutes BETWEEN 5 AND 60),
  cooldown_hours        INTEGER NOT NULL DEFAULT 24 CHECK (cooldown_hours BETWEEN 12 AND 72),

  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_min_below_displayed CHECK (min_secret_price < displayed_price)
);

CREATE INDEX IF NOT EXISTS idx_neg_settings_merchant ON public.product_negotiation_settings(merchant_id);
CREATE INDEX IF NOT EXISTS idx_neg_settings_product ON public.product_negotiation_settings(product_id);

DROP TRIGGER IF EXISTS trg_neg_settings_updated_at ON public.product_negotiation_settings;
CREATE TRIGGER trg_neg_settings_updated_at
  BEFORE UPDATE ON public.product_negotiation_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_negotiation_updated_at();

-- ============================================================================
-- 2. TABLE : product_negotiation_sessions (Sessions clients, offres & blocage 24 h)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.product_negotiation_sessions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id            TEXT NOT NULL REFERENCES public.product_negotiation_settings(product_id) ON DELETE CASCADE,
  visitor_key           TEXT NOT NULL CHECK (length(visitor_key) BETWEEN 3 AND 128),
  user_id               UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  attempts_used         INTEGER NOT NULL DEFAULT 0,
  last_offered_price    NUMERIC(12,2),
  accepted_price        NUMERIC(12,2),

  status                TEXT NOT NULL DEFAULT 'active' CHECK (
                          status IN ('active', 'accepted', 'expired', 'locked', 'ordered')
                        ),

  offer_expires_at      TIMESTAMPTZ,
  locked_until          TIMESTAMPTZ,
  ordered_at            TIMESTAMPTZ,
  checkout_token        TEXT DEFAULT encode(gen_random_bytes(20), 'hex'),

  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_neg_session_product_visitor UNIQUE (product_id, visitor_key)
);

CREATE INDEX IF NOT EXISTS idx_neg_sessions_lookup ON public.product_negotiation_sessions(product_id, visitor_key);
CREATE INDEX IF NOT EXISTS idx_neg_sessions_token ON public.product_negotiation_sessions(checkout_token);

DROP TRIGGER IF EXISTS trg_neg_sessions_updated_at ON public.product_negotiation_sessions;
CREATE TRIGGER trg_neg_sessions_updated_at
  BEFORE UPDATE ON public.product_negotiation_sessions
  FOR EACH ROW EXECUTE FUNCTION public.handle_negotiation_updated_at();

-- ============================================================================
-- 3. RLS : PROTECTION STRICTE DU PRIX MINIMUM SECRET
-- ============================================================================
ALTER TABLE public.product_negotiation_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_negotiation_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Commerçants gèrent leurs réglages de négociation" ON public.product_negotiation_settings;
CREATE POLICY "Commerçants gèrent leurs réglages de négociation"
  ON public.product_negotiation_settings
  FOR ALL
  TO authenticated
  USING (auth.uid() = merchant_id)
  WITH CHECK (auth.uid() = merchant_id);

DROP POLICY IF EXISTS "Commerçants consultent les négociations de leurs produits" ON public.product_negotiation_sessions;
CREATE POLICY "Commerçants consultent les négociations de leurs produits"
  ON public.product_negotiation_sessions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.product_negotiation_settings s
      WHERE s.product_id = product_negotiation_sessions.product_id
        AND s.merchant_id = auth.uid()
    )
  );

-- ============================================================================
-- 4. RPC 1 : get_negotiation_status (Synchronisation au chargement de la fiche)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_negotiation_status(
  p_product_id  TEXT,
  p_visitor_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings public.product_negotiation_settings%ROWTYPE;
  v_session  public.product_negotiation_sessions%ROWTYPE;
  v_now      TIMESTAMPTZ := NOW();
  v_lock     TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_settings
  FROM public.product_negotiation_settings
  WHERE product_id = p_product_id AND enabled = TRUE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'enabled', FALSE,
      'status', 'disabled'
    );
  END IF;

  SELECT * INTO v_session
  FROM public.product_negotiation_sessions
  WHERE product_id = p_product_id AND visitor_key = p_visitor_key;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'enabled', TRUE,
      'status', 'active',
      'remainingAttempts', v_settings.max_attempts,
      'maxAttempts', v_settings.max_attempts,
      'offerExpiryMinutes', v_settings.offer_expiry_minutes
    );
  END IF;

  -- Si une offre acceptée vient d'expirer → basculer en verrouillage 24 h
  IF v_session.status = 'accepted' AND v_session.offer_expires_at IS NOT NULL AND v_now > v_session.offer_expires_at THEN
    v_lock := v_now + make_interval(hours => v_settings.cooldown_hours);
    UPDATE public.product_negotiation_sessions
    SET status = 'expired', locked_until = v_lock
    WHERE id = v_session.id
    RETURNING * INTO v_session;
  END IF;

  -- Si le délai 24 h est terminé → réinitialiser la session
  IF v_session.locked_until IS NOT NULL AND v_now >= v_session.locked_until THEN
    UPDATE public.product_negotiation_sessions
    SET attempts_used = 0,
        status = 'active',
        accepted_price = NULL,
        offer_expires_at = NULL,
        locked_until = NULL,
        checkout_token = encode(gen_random_bytes(20), 'hex')
    WHERE id = v_session.id
    RETURNING * INTO v_session;
  END IF;

  IF v_session.locked_until IS NOT NULL AND v_now < v_session.locked_until THEN
    RETURN jsonb_build_object(
      'enabled', TRUE,
      'status', 'locked',
      'lockedUntil', v_session.locked_until,
      'remainingAttempts', 0,
      'maxAttempts', v_settings.max_attempts,
      'offerExpiryMinutes', v_settings.offer_expiry_minutes,
      'message', 'Votre session de négociation est terminée. Revenez demain pour proposer une nouvelle offre.'
    );
  END IF;

  IF v_session.status = 'accepted' AND v_session.offer_expires_at > v_now THEN
    RETURN jsonb_build_object(
      'enabled', TRUE,
      'status', 'accepted',
      'acceptedPrice', v_session.accepted_price,
      'offerExpiresAt', v_session.offer_expires_at,
      'checkoutToken', v_session.checkout_token,
      'remainingAttempts', GREATEST(v_settings.max_attempts - v_session.attempts_used, 0),
      'maxAttempts', v_settings.max_attempts,
      'offerExpiryMinutes', v_settings.offer_expiry_minutes,
      'message', 'Votre tarif négocié est actif. Finalisez votre commande avant la fin du compteur.'
    );
  END IF;

  RETURN jsonb_build_object(
    'enabled', TRUE,
    'status', v_session.status,
    'remainingAttempts', GREATEST(v_settings.max_attempts - v_session.attempts_used, 0),
    'maxAttempts', v_settings.max_attempts,
    'offerExpiryMinutes', v_settings.offer_expiry_minutes
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_negotiation_status(TEXT, TEXT) TO anon, authenticated;

-- ============================================================================
-- 5. RPC 2 : evaluate_negotiation_offer (Évaluation sécurisée côté serveur)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.evaluate_negotiation_offer(
  p_product_id    TEXT,
  p_visitor_key   TEXT,
  p_offered_price NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings      public.product_negotiation_settings%ROWTYPE;
  v_session       public.product_negotiation_sessions%ROWTYPE;
  v_now           TIMESTAMPTZ := NOW();
  v_new_attempts  INTEGER;
  v_gap_ratio     NUMERIC;
  v_expires_at    TIMESTAMPTZ;
  v_locked_until  TIMESTAMPTZ;
BEGIN
  IF p_visitor_key IS NULL OR length(trim(p_visitor_key)) < 3 THEN
    RETURN jsonb_build_object(
      'decision', 'invalid',
      'message', 'Identifiant de session invalide. Rechargez la page.'
    );
  END IF;

  SELECT * INTO v_settings
  FROM public.product_negotiation_settings
  WHERE product_id = p_product_id AND enabled = TRUE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'decision', 'disabled',
      'message', 'La négociation n''est pas activée sur ce produit.'
    );
  END IF;

  -- Créer la session si absente (anti-conflit) puis verrouiller la ligne (FOR UPDATE)
  INSERT INTO public.product_negotiation_sessions (product_id, visitor_key, user_id)
  VALUES (p_product_id, p_visitor_key, auth.uid())
  ON CONFLICT (product_id, visitor_key) DO NOTHING;

  SELECT * INTO v_session
  FROM public.product_negotiation_sessions
  WHERE product_id = p_product_id AND visitor_key = p_visitor_key
  FOR UPDATE;

  -- Vérifier si une offre acceptée a expiré → verrouillage 24 h
  IF v_session.status = 'accepted' AND v_session.offer_expires_at IS NOT NULL AND v_now > v_session.offer_expires_at THEN
    v_locked_until := v_now + make_interval(hours => v_settings.cooldown_hours);
    UPDATE public.product_negotiation_sessions
    SET status = 'expired', locked_until = v_locked_until
    WHERE id = v_session.id
    RETURNING * INTO v_session;
  END IF;

  -- Réinitialiser si le blocage 24 h est écoulé
  IF v_session.locked_until IS NOT NULL AND v_now >= v_session.locked_until THEN
    UPDATE public.product_negotiation_sessions
    SET attempts_used = 0,
        status = 'active',
        accepted_price = NULL,
        offer_expires_at = NULL,
        locked_until = NULL,
        checkout_token = encode(gen_random_bytes(20), 'hex')
    WHERE id = v_session.id
    RETURNING * INTO v_session;
  END IF;

  IF v_session.locked_until IS NOT NULL AND v_now < v_session.locked_until THEN
    RETURN jsonb_build_object(
      'decision', 'locked',
      'lockedUntil', v_session.locked_until,
      'remainingAttempts', 0,
      'message', 'Votre session de négociation est terminée. Revenez demain pour proposer une nouvelle offre.'
    );
  END IF;

  IF v_session.status = 'accepted' AND v_session.offer_expires_at > v_now THEN
    RETURN jsonb_build_object(
      'decision', 'accepted',
      'acceptedPrice', v_session.accepted_price,
      'offerExpiresAt', v_session.offer_expires_at,
      'checkoutToken', v_session.checkout_token,
      'remainingAttempts', GREATEST(v_settings.max_attempts - v_session.attempts_used, 0),
      'message', 'Votre offre est déjà validée. Finalisez votre commande avant la fin du compteur.'
    );
  END IF;

  IF p_offered_price IS NULL OR p_offered_price <= 0 OR p_offered_price >= v_settings.displayed_price THEN
    RETURN jsonb_build_object(
      'decision', 'invalid',
      'remainingAttempts', GREATEST(v_settings.max_attempts - v_session.attempts_used, 0),
      'message', 'Veuillez proposer un montant inférieur au prix affiché.'
    );
  END IF;

  v_new_attempts := v_session.attempts_used + 1;

  -- Cas A : Offre >= prix minimum secret → ACCEPTÉE
  IF p_offered_price >= v_settings.min_secret_price THEN
    v_expires_at := v_now + make_interval(mins => v_settings.offer_expiry_minutes);
    UPDATE public.product_negotiation_sessions
    SET attempts_used = v_new_attempts,
        last_offered_price = p_offered_price,
        accepted_price = p_offered_price,
        status = 'accepted',
        offer_expires_at = v_expires_at,
        checkout_token = encode(gen_random_bytes(20), 'hex')
    WHERE id = v_session.id
    RETURNING * INTO v_session;

    RETURN jsonb_build_object(
      'decision', 'accepted',
      'acceptedPrice', v_session.accepted_price,
      'offerExpiresAt', v_session.offer_expires_at,
      'checkoutToken', v_session.checkout_token,
      'remainingAttempts', GREATEST(v_settings.max_attempts - v_new_attempts, 0),
      'message', 'Offre acceptée ! Vous disposez de ' || v_settings.offer_expiry_minutes || ' minutes pour commander à ce tarif.'
    );
  END IF;

  -- Cas B : Offre < minimum ET tentatives épuisées → BLOCAGE 24 H
  IF v_new_attempts >= v_settings.max_attempts THEN
    v_locked_until := v_now + make_interval(hours => v_settings.cooldown_hours);
    UPDATE public.product_negotiation_sessions
    SET attempts_used = v_new_attempts,
        last_offered_price = p_offered_price,
        status = 'locked',
        locked_until = v_locked_until
    WHERE id = v_session.id;

    RETURN jsonb_build_object(
      'decision', 'locked',
      'lockedUntil', v_locked_until,
      'remainingAttempts', 0,
      'message', 'Cette offre reste en dessous du seuil de la boutique. Prochaine négociation disponible demain.'
    );
  END IF;

  -- Cas C : Offre inférieure avec tentatives restantes
  UPDATE public.product_negotiation_sessions
  SET attempts_used = v_new_attempts,
      last_offered_price = p_offered_price
  WHERE id = v_session.id;

  v_gap_ratio := (v_settings.min_secret_price - p_offered_price) / v_settings.min_secret_price;

  IF v_gap_ratio <= 0.12 THEN
    RETURN jsonb_build_object(
      'decision', 'almost_there',
      'remainingAttempts', v_settings.max_attempts - v_new_attempts,
      'message', 'On y est presque ! Montez légèrement votre proposition pour obtenir l''accord du vendeur.'
    );
  ELSE
    RETURN jsonb_build_object(
      'decision', 'too_low',
      'remainingAttempts', v_settings.max_attempts - v_new_attempts,
      'message', 'Votre proposition est un peu trop basse pour la boutique. Essayez de monter un peu.'
    );
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.evaluate_negotiation_offer(TEXT, TEXT, NUMERIC) TO anon, authenticated;

-- ============================================================================
-- 6. RPC 3 : verify_and_consume_negotiation_token (Sécurité Checkout / Commande)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.verify_and_consume_negotiation_token(
  p_product_id     TEXT,
  p_visitor_key    TEXT,
  p_checkout_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.product_negotiation_sessions%ROWTYPE;
  v_now     TIMESTAMPTZ := NOW();
BEGIN
  SELECT * INTO v_session
  FROM public.product_negotiation_sessions
  WHERE product_id = p_product_id
    AND visitor_key = p_visitor_key
    AND checkout_token = p_checkout_token
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'valid', FALSE,
      'message', 'Jeton de négociation introuvable ou invalide.'
    );
  END IF;

  IF v_session.status = 'ordered' THEN
    RETURN jsonb_build_object(
      'valid', FALSE,
      'message', 'Cette offre négociée a déjà été utilisée pour une commande.'
    );
  END IF;

  IF v_session.status <> 'accepted' OR v_session.offer_expires_at IS NULL OR v_now > v_session.offer_expires_at THEN
    RETURN jsonb_build_object(
      'valid', FALSE,
      'message', 'Le délai de cette offre négociée est expiré.'
    );
  END IF;

  UPDATE public.product_negotiation_sessions
  SET status = 'ordered',
      ordered_at = v_now
  WHERE id = v_session.id;

  RETURN jsonb_build_object(
    'valid', TRUE,
    'acceptedPrice', v_session.accepted_price,
    'sessionId', v_session.id,
    'message', 'Tarif négocié vérifié et verrouillé pour cette commande.'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_and_consume_negotiation_token(TEXT, TEXT, TEXT) TO authenticated, service_role;

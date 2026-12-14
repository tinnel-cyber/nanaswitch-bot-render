-- ==============================================================================
-- MIGRATION SUPABASE : POINTS 11 & 12 — IDEMPOTENCE STRICTE WEBHOOKS MOBILE MONEY
--                      & COMMISSION UNIFORME 14 %
-- Date : 2026-12-13
-- 100% Idempotent & Schema-Safe
-- ==============================================================================

-- 1. Commission par défaut alignée sur 14 % (au lieu de 5 %) sur nanaswitch_splits
DO $$
BEGIN
  IF to_regclass('public.nanaswitch_splits') IS NOT NULL THEN
    ALTER TABLE public.nanaswitch_splits
      ALTER COLUMN commission_percent SET DEFAULT 14;
  END IF;
END $$;

-- 2. Index UNIQUE anti-rejeu sur (gateway, transaction_id) dans nanaswitch_splits
--    Empêche qu'une même transaction opérateur (Wave, Orange Money, MTN, Moov)
--    soit créditée deux fois même si rejouée sous un order_id différent.
DO $$
BEGIN
  IF to_regclass('public.nanaswitch_splits') IS NOT NULL THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_nanaswitch_splits_gateway_tx
      ON public.nanaswitch_splits (lower(gateway), transaction_id)
      WHERE transaction_id IS NOT NULL AND transaction_id <> '';
  END IF;
END $$;

-- 3. Index UNIQUE anti-rejeu sur payment_logs pour les transactions en succès
--    Verrouille l'Edge Function supabase/functions/payment-webhook contre les rejeux concurrents.
DO $$
BEGIN
  IF to_regclass('public.payment_logs') IS NOT NULL THEN
    CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_logs_success_tx
      ON public.payment_logs (transaction_id)
      WHERE transaction_id IS NOT NULL
        AND transaction_id <> ''
        AND upper(status) IN ('SUCCESS', 'COMPLETED', 'PAID', 'APPROVED', 'VALIDATED', 'CONFIRMED', 'ACCEPTED');
  END IF;
END $$;

-- 4. Durcissement de la RPC ACID execute_nanaswitch_split_atomic :
--    Idempotence stricte sur order_id ET sur (lower(gateway), transaction_id)
CREATE OR REPLACE FUNCTION public.execute_nanaswitch_split_atomic(
  p_order_id text,
  p_store_id text,
  p_transaction_id text,
  p_gateway text,
  p_total_amount numeric,
  p_vendor_share numeric,
  p_platform_commission numeric,
  p_commission_percent numeric,
  p_currency text default 'XOF',
  p_central_wallet_id text default 'nanasore_central'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.nanaswitch_splits%rowtype;
  v_inserted_order_id text;
  v_clean_gateway text := lower(coalesce(nullif(trim(p_gateway), ''), 'saspay'));
  v_clean_tx text := coalesce(trim(p_transaction_id), '');
BEGIN
  IF p_total_amount IS NULL OR p_total_amount <= 0 THEN
    RAISE EXCEPTION 'Invalid split amount: %', p_total_amount;
  END IF;

  -- Garde atomique sur (gateway, transaction_id) avant insertion
  IF v_clean_tx <> '' THEN
    SELECT * INTO v_existing
    FROM public.nanaswitch_splits
    WHERE lower(gateway) = v_clean_gateway
      AND transaction_id = v_clean_tx
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', true,
        'alreadyProcessed', true,
        'idempotencyKey', 'gateway_transaction_id',
        'persisted', true,
        'orderId', v_existing.order_id,
        'storeId', v_existing.store_id,
        'transactionId', v_existing.transaction_id,
        'gateway', v_existing.gateway,
        'totalAmount', v_existing.total_amount,
        'vendorShare', v_existing.vendor_share,
        'platformCommission', v_existing.platform_commission,
        'commissionPercent', v_existing.commission_percent
      );
    END IF;
  END IF;

  -- Insertion ACID avec capture des conflits sur order_id OU (lower(gateway), transaction_id)
  BEGIN
    INSERT INTO public.nanaswitch_splits (
      order_id, store_id, transaction_id, gateway,
      total_amount, vendor_share, platform_commission,
      commission_percent, currency, processed_at
    )
    VALUES (
      p_order_id, p_store_id, v_clean_tx, v_clean_gateway,
      p_total_amount, p_vendor_share, p_platform_commission,
      p_commission_percent, p_currency, now()
    )
    ON CONFLICT (order_id) DO NOTHING
    RETURNING order_id INTO v_inserted_order_id;
  EXCEPTION
    WHEN unique_violation THEN
      v_inserted_order_id := NULL;
  END;

  IF v_inserted_order_id IS NULL THEN
    SELECT * INTO v_existing
    FROM public.nanaswitch_splits
    WHERE order_id = p_order_id
       OR (v_clean_tx <> '' AND lower(gateway) = v_clean_gateway AND transaction_id = v_clean_tx)
    LIMIT 1;

    RETURN jsonb_build_object(
      'success', true,
      'alreadyProcessed', true,
      'idempotencyKey', 'unique_constraint',
      'persisted', true,
      'orderId', v_existing.order_id,
      'storeId', v_existing.store_id,
      'transactionId', v_existing.transaction_id,
      'gateway', v_existing.gateway,
      'totalAmount', v_existing.total_amount,
      'vendorShare', v_existing.vendor_share,
      'platformCommission', v_existing.platform_commission,
      'commissionPercent', v_existing.commission_percent
    );
  END IF;

  -- Crédit atomique du NaNa Wallet du marchand (une seule fois)
  INSERT INTO public.nanaswitch_wallets (store_id, balance, total_earned, currency, updated_at)
  VALUES (p_store_id, p_vendor_share, p_vendor_share, p_currency, now())
  ON CONFLICT (store_id) DO UPDATE
  SET balance = public.nanaswitch_wallets.balance + excluded.balance,
      total_earned = public.nanaswitch_wallets.total_earned + excluded.total_earned,
      currency = excluded.currency,
      updated_at = now();

  -- Crédit atomique de la commission plateforme (14 %)
  IF p_platform_commission > 0 THEN
    INSERT INTO public.nanaswitch_wallets (store_id, balance, total_earned, currency, updated_at)
    VALUES (p_central_wallet_id, p_platform_commission, p_platform_commission, p_currency, now())
    ON CONFLICT (store_id) DO UPDATE
    SET balance = public.nanaswitch_wallets.balance + excluded.balance,
        total_earned = public.nanaswitch_wallets.total_earned + excluded.total_earned,
        currency = excluded.currency,
        updated_at = now();
  END IF;

  -- Marquer la transaction PAID dans la même transaction ACID
  INSERT INTO public.nanaswitch_transactions (
    order_id, store_id, amount, currency, gateway, provider, transaction_id, status, updated_at
  )
  VALUES (
    p_order_id, p_store_id, p_total_amount, p_currency, v_clean_gateway, upper(v_clean_gateway), v_clean_tx, 'PAID', now()
  )
  ON CONFLICT (order_id) DO UPDATE
  SET status = 'PAID',
      transaction_id = excluded.transaction_id,
      gateway = excluded.gateway,
      provider = excluded.provider,
      updated_at = now();

  RETURN jsonb_build_object(
    'success', true,
    'alreadyProcessed', false,
    'persisted', true,
    'orderId', p_order_id,
    'storeId', p_store_id,
    'transactionId', v_clean_tx,
    'gateway', v_clean_gateway,
    'totalAmount', p_total_amount,
    'vendorShare', p_vendor_share,
    'platformCommission', p_platform_commission,
    'commissionPercent', p_commission_percent
  );
END;
$$;

REVOKE ALL ON FUNCTION public.execute_nanaswitch_split_atomic(text, text, text, text, numeric, numeric, numeric, numeric, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_nanaswitch_split_atomic(text, text, text, text, numeric, numeric, numeric, numeric, text, text) TO service_role;

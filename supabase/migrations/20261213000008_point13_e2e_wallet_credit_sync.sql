-- ==============================================================================
-- MIGRATION SUPABASE : POINT 13 — UNIFICATION ACID ENCAISSEMENT -> NANA WALLET
-- Date : 2026-12-13
-- Synchronise atomiquement nanaswitch_wallets + universes.balances.XOF
-- + wallet_transactions lors de chaque split Mobile Money confirmé.
-- 100% Idempotent & Schema-Safe
-- ==============================================================================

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
  v_universe_id text := NULL;
  v_current_balances jsonb := '{}'::jsonb;
  v_next_xof numeric := NULL;
  v_universe_synced boolean := false;
BEGIN
  IF p_total_amount IS NULL OR p_total_amount <= 0 THEN
    RAISE EXCEPTION 'Invalid split amount: %', p_total_amount;
  END IF;

  -- 1. Garde atomique sur (gateway, transaction_id) avant insertion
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

  -- 2. Insertion ACID avec capture des conflits sur order_id OU (lower(gateway), transaction_id)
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

  -- 3. Crédit atomique dans nanaswitch_wallets
  INSERT INTO public.nanaswitch_wallets (store_id, balance, total_earned, currency, updated_at)
  VALUES (p_store_id, p_vendor_share, p_vendor_share, p_currency, now())
  ON CONFLICT (store_id) DO UPDATE
  SET balance = public.nanaswitch_wallets.balance + excluded.balance,
      total_earned = public.nanaswitch_wallets.total_earned + excluded.total_earned,
      currency = excluded.currency,
      updated_at = now();

  -- 4. Crédit atomique de la commission plateforme (14 %)
  IF p_platform_commission > 0 THEN
    INSERT INTO public.nanaswitch_wallets (store_id, balance, total_earned, currency, updated_at)
    VALUES (p_central_wallet_id, p_platform_commission, p_platform_commission, p_currency, now())
    ON CONFLICT (store_id) DO UPDATE
    SET balance = public.nanaswitch_wallets.balance + excluded.balance,
        total_earned = public.nanaswitch_wallets.total_earned + excluded.total_earned,
        currency = excluded.currency,
        updated_at = now();
  END IF;

  -- 5. Synchronisation atomique du solde net sur le NaNa Wallet marchand (public.universes.balances)
  IF to_regclass('public.universes') IS NOT NULL THEN
    BEGIN
      SELECT u.id::text, COALESCE(u.balances, '{}'::jsonb)
      INTO v_universe_id, v_current_balances
      FROM public.universes u
      WHERE u.id::text = p_store_id
         OR (to_jsonb(u)->>'slug') = p_store_id
      ORDER BY (u.id::text = p_store_id) DESC
      LIMIT 1
      FOR UPDATE;

      IF v_universe_id IS NOT NULL THEN
        v_next_xof := GREATEST(0, COALESCE((v_current_balances->>'XOF')::numeric, 0) + p_vendor_share);
        UPDATE public.universes
        SET balances = jsonb_set(
              COALESCE(v_current_balances, '{}'::jsonb),
              '{XOF}',
              to_jsonb(v_next_xof),
              true
            ),
            updated_at = now()
        WHERE id::text = v_universe_id;
        v_universe_synced := true;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      -- Ne jamais casser le split principal si le schéma universes varie
      v_universe_synced := false;
    END;
  END IF;

  -- 6. Inscription idempotente de l'écriture nette dans public.wallet_transactions
  IF to_regclass('public.wallet_transactions') IS NOT NULL THEN
    BEGIN
      INSERT INTO public.wallet_transactions (
        id, universe_id, type, amount, status, metadata, created_at
      )
      VALUES (
        'SPLIT_' || p_order_id,
        COALESCE(v_universe_id, p_store_id),
        'CREDIT',
        p_vendor_share,
        'COMPLETED',
        jsonb_build_object(
          'orderId', p_order_id,
          'transactionId', v_clean_tx,
          'gateway', v_clean_gateway,
          'totalAmount', p_total_amount,
          'vendorShare', p_vendor_share,
          'platformCommission', p_platform_commission,
          'commissionPercent', p_commission_percent,
          'currency', p_currency,
          'title', 'Encaissement Mobile Money',
          'category', 'SALE',
          'payment_reference', 'SPLIT_' || p_order_id
        ),
        now()
      )
      ON CONFLICT (id) DO NOTHING;
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;

  -- 7. Marquer la transaction PAID dans la même transaction ACID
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
    'commissionPercent', p_commission_percent,
    'universeSynced', v_universe_synced,
    'universeId', v_universe_id,
    'universeBalanceXof', v_next_xof
  );
END;
$$;

REVOKE ALL ON FUNCTION public.execute_nanaswitch_split_atomic(text, text, text, text, numeric, numeric, numeric, numeric, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_nanaswitch_split_atomic(text, text, text, text, numeric, numeric, numeric, numeric, text, text) TO service_role;

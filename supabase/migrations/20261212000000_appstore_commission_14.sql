-- AppStore / Marketplace : commission alignée sur le Plan Commission officiel (14 % Nanasore / 86 % créateur)
-- Source unique côté code : src/config/commissionRates.ts
CREATE OR REPLACE FUNCTION public.record_flexmarket_purchase(
  p_template_id TEXT,
  p_template_title TEXT,
  p_buyer_id TEXT,
  p_buyer_email TEXT,
  p_author_id TEXT,
  p_author_name TEXT,
  p_amount_fcfa INTEGER,
  p_payment_provider TEXT DEFAULT 'UltimateCheckout',
  p_payment_reference TEXT DEFAULT NULL
)
RETURNS public.flexmarket_purchases
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_creator_share INTEGER;
  v_platform_fee INTEGER;
  v_row public.flexmarket_purchases;
BEGIN
  v_creator_share := FLOOR(COALESCE(p_amount_fcfa, 0) * 0.86);
  v_platform_fee := GREATEST(0, COALESCE(p_amount_fcfa, 0) - v_creator_share);

  INSERT INTO public.flexmarket_purchases (
    template_id, template_title, buyer_id, buyer_email, author_id, author_name,
    amount_fcfa, creator_share_fcfa, platform_fee_fcfa,
    payment_provider, payment_reference, status
  ) VALUES (
    p_template_id,
    COALESCE(p_template_title, p_template_id),
    p_buyer_id, p_buyer_email, p_author_id,
    COALESCE(p_author_name, 'NaNaSwitch Official'),
    COALESCE(p_amount_fcfa, 0), v_creator_share, v_platform_fee,
    COALESCE(p_payment_provider, 'UltimateCheckout'),
    p_payment_reference, 'completed'
  )
  RETURNING * INTO v_row;

  UPDATE public.flexmarket_templates
  SET clones_count = clones_count + 1, updated_at = NOW()
  WHERE id = p_template_id;

  RETURN v_row;
END;
$$;

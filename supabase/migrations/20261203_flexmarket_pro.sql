-- ============================================================================
-- FLEXMARKET PRO — TABLES, INDEXES, RLS & RPC (ACHATS, CLONES & REVENUS 80/20)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Catalogue des templates publiés sur FlexMarket Pro
CREATE TABLE IF NOT EXISTS public.flexmarket_templates (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  cat TEXT NOT NULL CHECK (cat IN ('app', 'funnel', 'site', 'theme')),
  cat_label TEXT NOT NULL,
  price_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (price_fcfa >= 0),
  price_eur NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price_eur >= 0),
  rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00,
  clones_count INTEGER NOT NULL DEFAULT 0,
  author_id TEXT,
  author_name TEXT NOT NULL DEFAULT 'Mon Studio',
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  thumb_type TEXT NOT NULL DEFAULT 'bento',
  primary_color TEXT NOT NULL DEFAULT '#1d4ed8',
  accent_color TEXT NOT NULL DEFAULT '#6366f1',
  bg_color TEXT NOT NULL DEFAULT '#08080c',
  routes JSONB NOT NULL DEFAULT '["/"]'::jsonb,
  app_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  specs JSONB NOT NULL DEFAULT '{}'::jsonb,
  blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'pending', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flexmarket_templates_cat ON public.flexmarket_templates (cat);
CREATE INDEX IF NOT EXISTS idx_flexmarket_templates_status ON public.flexmarket_templates (status);
CREATE INDEX IF NOT EXISTS idx_flexmarket_templates_author ON public.flexmarket_templates (author_name);

-- 2. Achats, activations & partage de revenus (80% créateur / 20% plateforme)
CREATE TABLE IF NOT EXISTS public.flexmarket_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id TEXT NOT NULL,
  template_title TEXT NOT NULL DEFAULT '',
  buyer_id TEXT,
  buyer_email TEXT,
  author_id TEXT,
  author_name TEXT NOT NULL DEFAULT 'NaNaSwitch Official',
  amount_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (amount_fcfa >= 0),
  creator_share_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (creator_share_fcfa >= 0),
  platform_fee_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (platform_fee_fcfa >= 0),
  payment_provider TEXT NOT NULL DEFAULT 'UltimateCheckout',
  payment_reference TEXT,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'refunded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flexmarket_purchases_buyer ON public.flexmarket_purchases (buyer_id);
CREATE INDEX IF NOT EXISTS idx_flexmarket_purchases_author ON public.flexmarket_purchases (author_name);
CREATE INDEX IF NOT EXISTS idx_flexmarket_purchases_tpl ON public.flexmarket_purchases (template_id);

-- 3. Fonction atomique : enregistre l'achat (80/20) + incrémente clones_count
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
  v_creator_share := FLOOR(COALESCE(p_amount_fcfa, 0) * 0.80);
  v_platform_fee := GREATEST(0, COALESCE(p_amount_fcfa, 0) - v_creator_share);

  INSERT INTO public.flexmarket_purchases (
    template_id,
    template_title,
    buyer_id,
    buyer_email,
    author_id,
    author_name,
    amount_fcfa,
    creator_share_fcfa,
    platform_fee_fcfa,
    payment_provider,
    payment_reference,
    status
  ) VALUES (
    p_template_id,
    COALESCE(p_template_title, p_template_id),
    p_buyer_id,
    p_buyer_email,
    p_author_id,
    COALESCE(p_author_name, 'NaNaSwitch Official'),
    COALESCE(p_amount_fcfa, 0),
    v_creator_share,
    v_platform_fee,
    COALESCE(p_payment_provider, 'UltimateCheckout'),
    p_payment_reference,
    'completed'
  )
  RETURNING * INTO v_row;

  UPDATE public.flexmarket_templates
  SET clones_count = clones_count + 1,
      updated_at = NOW()
  WHERE id = p_template_id;

  RETURN v_row;
END;
$$;

-- 4. Sécurité RLS (Row Level Security)
ALTER TABLE public.flexmarket_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flexmarket_purchases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS flexmarket_templates_public_read ON public.flexmarket_templates;
CREATE POLICY flexmarket_templates_public_read
  ON public.flexmarket_templates
  FOR SELECT
  USING (status = 'approved' OR auth.uid()::text = author_id);

DROP POLICY IF EXISTS flexmarket_templates_auth_insert ON public.flexmarket_templates;
CREATE POLICY flexmarket_templates_auth_insert
  ON public.flexmarket_templates
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated' OR auth.role() = 'service_role');

DROP POLICY IF EXISTS flexmarket_templates_owner_update ON public.flexmarket_templates;
CREATE POLICY flexmarket_templates_owner_update
  ON public.flexmarket_templates
  FOR UPDATE
  USING (auth.uid()::text = author_id OR auth.role() = 'service_role');

DROP POLICY IF EXISTS flexmarket_purchases_read_own ON public.flexmarket_purchases;
CREATE POLICY flexmarket_purchases_read_own
  ON public.flexmarket_purchases
  FOR SELECT
  USING (
    auth.uid()::text = buyer_id
    OR auth.uid()::text = author_id
    OR auth.role() = 'service_role'
  );

DROP POLICY IF EXISTS flexmarket_purchases_auth_insert ON public.flexmarket_purchases;
CREATE POLICY flexmarket_purchases_auth_insert
  ON public.flexmarket_purchases
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated' OR auth.role() = 'service_role');

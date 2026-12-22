-- ============================================================================
-- SCHÉMA SQL SUPABASE : DIAGNOSTIC EXPRESS (VERSION PRODUCTION v3)
-- Sécurité : Le score, les drapeaux (optimal / caution / incompatible) et les
-- libellés sont systématiquement relus depuis product_diagnostic_configs côté
-- serveur, jamais approuvés depuis le navigateur.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION public.handle_diagnostic_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. TABLE : product_diagnostic_configs (Configuration par produit)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.product_diagnostic_configs (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id                TEXT NOT NULL UNIQUE,
  merchant_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled                   BOOLEAN NOT NULL DEFAULT TRUE,

  category_type             TEXT NOT NULL DEFAULT 'cosmetic' CHECK (
                              category_type IN ('cosmetic', 'course', 'digital', 'custom')
                            ),
  headline                  TEXT NOT NULL DEFAULT 'Vérifiez si ce produit est fait pour vous en 20 secondes',
  subheadline               TEXT NOT NULL DEFAULT 'Répondez à 3 questions rapides pour obtenir une recommandation personnalisée.',

  -- Tableau JSONB des questions :
  -- [{ id, question, helperText, options: [{ id, label, sublabel, scoreDelta, flag }] }]
  -- flag autorisé : 'optimal' | 'caution' | 'incompatible'
  questions                 JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- Textes personnalisés pour les 3 niveaux de verdict
  high_match_title          TEXT NOT NULL DEFAULT 'Parfaitement adapté à votre profil',
  high_match_advice         TEXT NOT NULL DEFAULT 'Ce produit répond directement à vos besoins actuels et vous offrira des résultats optimaux.',

  caution_match_title       TEXT NOT NULL DEFAULT 'Adapté avec quelques précautions',
  caution_match_advice      TEXT NOT NULL DEFAULT 'Ce produit convient à votre situation, en suivant simplement les conseils d''utilisation ci-dessous.',

  low_match_title           TEXT NOT NULL DEFAULT 'Ce produit n''est pas le plus adapté pour vous',
  low_match_advice          TEXT NOT NULL DEFAULT 'Par souci de transparence, nous vous conseillons plutôt une alternative mieux adaptée à votre profil.',

  -- Produit alternatif recommandé si verdict = not_recommended
  alternative_product_id    TEXT,
  alternative_product_name  TEXT,
  alternative_product_image TEXT,
  alternative_product_price NUMERIC(12,2),

  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diag_configs_merchant ON public.product_diagnostic_configs(merchant_id);
CREATE INDEX IF NOT EXISTS idx_diag_configs_product ON public.product_diagnostic_configs(product_id);

DROP TRIGGER IF EXISTS trg_diag_configs_updated_at ON public.product_diagnostic_configs;
CREATE TRIGGER trg_diag_configs_updated_at
  BEFORE UPDATE ON public.product_diagnostic_configs
  FOR EACH ROW EXECUTE FUNCTION public.handle_diagnostic_updated_at();

-- ============================================================================
-- 2. TABLE : product_diagnostic_submissions (Réponses & suivi conversion)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.product_diagnostic_submissions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id            TEXT NOT NULL REFERENCES public.product_diagnostic_configs(product_id) ON DELETE CASCADE,
  visitor_key           TEXT NOT NULL CHECK (length(visitor_key) BETWEEN 3 AND 128),
  user_id               UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  -- Réponses validées côté serveur
  answers               JSONB NOT NULL DEFAULT '[]'::jsonb,
  computed_score        INTEGER NOT NULL DEFAULT 0,
  verdict               TEXT NOT NULL CHECK (
                          verdict IN ('highly_compatible', 'compatible_with_caution', 'not_recommended')
                        ),
  personalized_summary  TEXT NOT NULL,
  converted_to_order    BOOLEAN NOT NULL DEFAULT FALSE,

  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diag_submissions_product ON public.product_diagnostic_submissions(product_id);
CREATE INDEX IF NOT EXISTS idx_diag_submissions_visitor ON public.product_diagnostic_submissions(visitor_key);

-- ============================================================================
-- 3. RLS (SÉCURITÉ SUPABASE)
-- ============================================================================
ALTER TABLE public.product_diagnostic_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_diagnostic_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lecture publique des diagnostics actifs" ON public.product_diagnostic_configs;
CREATE POLICY "Lecture publique des diagnostics actifs"
  ON public.product_diagnostic_configs
  FOR SELECT
  TO anon, authenticated
  USING (enabled = TRUE);

DROP POLICY IF EXISTS "Commerçants gèrent leurs diagnostics" ON public.product_diagnostic_configs;
CREATE POLICY "Commerçants gèrent leurs diagnostics"
  ON public.product_diagnostic_configs
  FOR ALL
  TO authenticated
  USING (auth.uid() = merchant_id)
  WITH CHECK (auth.uid() = merchant_id);

DROP POLICY IF EXISTS "Commerçants consultent les soumissions de leurs produits" ON public.product_diagnostic_submissions;
CREATE POLICY "Commerçants consultent les soumissions de leurs produits"
  ON public.product_diagnostic_submissions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.product_diagnostic_configs c
      WHERE c.product_id = product_diagnostic_submissions.product_id
        AND c.merchant_id = auth.uid()
    )
  );

-- ============================================================================
-- 4. RPC : evaluate_product_diagnostic (Recalcul 100 % côté serveur)
-- Le client envoie uniquement [{ questionId, optionId }]. Les scores, drapeaux
-- et libellés sont relus directement dans v_config.questions.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.evaluate_product_diagnostic(
  p_product_id   TEXT,
  p_visitor_key  TEXT,
  p_answers      JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_config          public.product_diagnostic_configs%ROWTYPE;
  v_client_ans      JSONB;
  v_cfg_question    JSONB;
  v_cfg_option      JSONB;
  v_matched_count   INTEGER := 0;
  v_score           INTEGER := 50;
  v_has_incompat    BOOLEAN := FALSE;
  v_caution_count   INTEGER := 0;
  v_verdict         TEXT;
  v_title           TEXT;
  v_advice          TEXT;
  v_labels          TEXT[] := ARRAY[]::TEXT[];
  v_verified_ans    JSONB := '[]'::jsonb;
  v_summary         TEXT;
  v_submission_id   UUID;
  v_opt_flag        TEXT;
  v_opt_delta       INTEGER;
  v_opt_label       TEXT;
BEGIN
  IF p_visitor_key IS NULL OR length(trim(p_visitor_key)) < 3 THEN
    RETURN jsonb_build_object('error', 'Identifiant de session invalide.');
  END IF;

  SELECT * INTO v_config
  FROM public.product_diagnostic_configs
  WHERE product_id = p_product_id AND enabled = TRUE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Le diagnostic n''est pas activé pour ce produit.');
  END IF;

  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' THEN
    RETURN jsonb_build_object('error', 'Format de réponses invalide.');
  END IF;

  -- Pour chaque question configurée côté serveur, rechercher la réponse correspondante
  FOR v_cfg_question IN SELECT * FROM jsonb_array_elements(v_config.questions)
  LOOP
    SELECT ans INTO v_client_ans
    FROM jsonb_array_elements(p_answers) AS ans
    WHERE ans->>'questionId' = v_cfg_question->>'id'
    LIMIT 1;

    IF v_client_ans IS NOT NULL THEN
      SELECT opt INTO v_cfg_option
      FROM jsonb_array_elements(v_cfg_question->'options') AS opt
      WHERE opt->>'id' = v_client_ans->>'optionId'
      LIMIT 1;

      IF v_cfg_option IS NOT NULL THEN
        v_matched_count := v_matched_count + 1;
        v_opt_delta := COALESCE((v_cfg_option->>'scoreDelta')::INTEGER, 0);
        v_opt_flag  := COALESCE(v_cfg_option->>'flag', 'optimal');
        v_opt_label := COALESCE(v_cfg_option->>'label', '');

        v_score := v_score + v_opt_delta;
        v_labels := array_append(v_labels, v_opt_label);

        IF v_opt_flag = 'incompatible' THEN
          v_has_incompat := TRUE;
        ELSIF v_opt_flag = 'caution' THEN
          v_caution_count := v_caution_count + 1;
        END IF;

        v_verified_ans := v_verified_ans || jsonb_build_array(
          jsonb_build_object(
            'questionId', v_cfg_question->>'id',
            'questionText', v_cfg_question->>'question',
            'optionId', v_cfg_option->>'id',
            'optionLabel', v_opt_label,
            'scoreDelta', v_opt_delta,
            'flag', v_opt_flag
          )
        );
      END IF;
    END IF;
  END LOOP;

  IF v_matched_count = 0 THEN
    RETURN jsonb_build_object('error', 'Aucune réponse valide reconnue pour ce diagnostic.');
  END IF;

  v_score := GREATEST(15, LEAST(99, v_score));

  IF v_has_incompat OR v_score < 45 THEN
    v_verdict := 'not_recommended';
    v_title := v_config.low_match_title;
    v_advice := v_config.low_match_advice;
    v_score := LEAST(v_score, 42);
  ELSIF v_caution_count > 0 OR v_score < 75 THEN
    v_verdict := 'compatible_with_caution';
    v_title := v_config.caution_match_title;
    v_advice := v_config.caution_match_advice;
  ELSE
    v_verdict := 'highly_compatible';
    v_title := v_config.high_match_title;
    v_advice := v_config.high_match_advice;
  END IF;

  v_summary := 'Selon votre profil (' || array_to_string(v_labels, ' • ') || ') : ' || v_advice;

  INSERT INTO public.product_diagnostic_submissions (
    product_id,
    visitor_key,
    user_id,
    answers,
    computed_score,
    verdict,
    personalized_summary
  )
  VALUES (
    p_product_id,
    p_visitor_key,
    auth.uid(),
    v_verified_ans,
    v_score,
    v_verdict,
    v_summary
  )
  RETURNING id INTO v_submission_id;

  RETURN jsonb_build_object(
    'submissionId', v_submission_id,
    'verdict', v_verdict,
    'score', v_score,
    'title', v_title,
    'summary', v_summary,
    'selectedLabels', to_jsonb(v_labels),
    'alternativeProduct', CASE
      WHEN v_verdict = 'not_recommended' AND v_config.alternative_product_id IS NOT NULL THEN
        jsonb_build_object(
          'id', v_config.alternative_product_id,
          'name', v_config.alternative_product_name,
          'imageUrl', v_config.alternative_product_image,
          'price', v_config.alternative_product_price
        )
      ELSE NULL
    END
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.evaluate_product_diagnostic(TEXT, TEXT, JSONB) TO anon, authenticated;

-- Marquer qu'un diagnostic a conduit à une commande
CREATE OR REPLACE FUNCTION public.mark_diagnostic_converted(p_submission_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.product_diagnostic_submissions
  SET converted_to_order = TRUE
  WHERE id = p_submission_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_diagnostic_converted(UUID) TO anon, authenticated;

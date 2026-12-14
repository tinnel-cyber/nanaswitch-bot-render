-- ============================================================================
-- MIGRATION COMPLÉMENTAIRE SUPABASE : SLIDES DÉFILANTES PAR MODULE
-- À exécuter après votre schéma packs / courses / modules / lessons / pack_licenses
-- ============================================================================

alter table public.modules
  add column if not exists is_configured boolean not null default false,
  add column if not exists slides_config jsonb not null default '{
    "auto_play": true,
    "interval_sec": 8,
    "loop": true,
    "show_ticker": true,
    "ticker_text": ""
  }'::jsonb,
  add column if not exists slides_items jsonb not null default '[]'::jsonb;

-- Exemple de mise à jour d'un module lors de "Valider & Activer"
-- supabase.from('modules').update({
--   title: 'Dossier 1 — Mon Titre Personnalisé',
--   is_configured: true,
--   is_active: true,
--   slides_config: { auto_play: true, interval_sec: 8, loop: true, show_ticker: true, ticker_text: '...' },
--   slides_items: [{ id: 'sl-1', kicker: 'MODULE 1', title: '...', body: '...', bullets: ['...'] }]
-- }).eq('id', moduleId);

-- Note : Dans votre fonction RPC install_pack_for_tenant(), ajoutez slides_config et slides_items
-- dans l'INSERT INTO public.modules afin que les slides du pack modèle soient clonées
-- en même temps que les dossiers (avec is_configured = false et is_active = false par défaut).

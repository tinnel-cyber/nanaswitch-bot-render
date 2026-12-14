-- ============================================================================
-- MIGRATION COMPLÉMENTAIRE SUPABASE : SLIDES DÉFILANTES PAR MODULE (public.plr_modules)
-- ============================================================================

do $$
begin
  if to_regclass('public.plr_modules') is not null then
    alter table public.plr_modules
      add column if not exists is_configured boolean not null default false,
      add column if not exists slides_config jsonb not null default '{
        "auto_play": true,
        "interval_sec": 8,
        "loop": true,
        "show_ticker": true,
        "ticker_text": ""
      }'::jsonb,
      add column if not exists slides_items jsonb not null default '[]'::jsonb;
  end if;
end $$;

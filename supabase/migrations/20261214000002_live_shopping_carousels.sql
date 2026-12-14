-- ============================================================================
-- SUPABASE : TABLE CARROUSELS LIVE SHOPPING (IMAGES & VIDÉOS MULTI-TENANT)
-- Compatible Propriétaires, Ambassadeurs (Gestionnaires délégués), Super Admin
-- + Synchronisation Temps Réel (Supabase Realtime) vers les spectateurs
-- ============================================================================

create table if not exists public.live_shopping_carousels (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null,
  session_id text not null default 'default',
  title text not null default 'Carrousel Live Shopping',
  interval_sec int not null default 7,
  default_whatsapp text not null default '',
  is_active boolean not null default true,
  items jsonb not null default '[]'::jsonb,
  -- Format de chaque élément dans items :
  -- { "id": "item-1", "type": "image"|"video", "src": "https://...", "title": "...", "price": 25000, "oldPrice": 30000, "whatsapp": "226..." }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint live_shopping_carousels_tenant_session_uniq unique (tenant_id, session_id)
);

create index if not exists idx_live_shopping_carousels_tenant_session
  on public.live_shopping_carousels (tenant_id, session_id);

-- Trigger updated_at automatique
create or replace function public.set_live_shopping_carousels_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_live_shopping_carousels_updated_at on public.live_shopping_carousels;
create trigger trg_live_shopping_carousels_updated_at
  before update on public.live_shopping_carousels
  for each row
  execute function public.set_live_shopping_carousels_updated_at();

alter table public.live_shopping_carousels enable row level security;

-- Lecture publique pour les spectateurs quand le carrousel est actif
drop policy if exists "spectators_read_active_carousel" on public.live_shopping_carousels;
create policy "spectators_read_active_carousel"
  on public.live_shopping_carousels
  for select
  using (is_active = true);

-- Gestion complète réservée au tenant propriétaire, gestionnaire délégué (Ambassadeur) ou Super Admin
drop policy if exists "tenant_manage_own_carousel" on public.live_shopping_carousels;
create policy "tenant_manage_own_carousel"
  on public.live_shopping_carousels
  for all
  using (
    public.nana_rls_can_access_tenant(tenant_id, 'products')
  )
  with check (
    public.nana_rls_can_access_tenant(tenant_id, 'products')
  );

-- Activation Supabase Realtime pour synchronisation instantanée Hôte -> Spectateurs
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'live_shopping_carousels'
    ) then
      alter publication supabase_realtime add table public.live_shopping_carousels;
    end if;
  end if;
end $$;

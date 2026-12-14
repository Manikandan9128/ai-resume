-- Per-user integration settings (Apify token). RLS: own row only.
create table public.user_settings (
  user_id uuid primary key references public.users(id) on delete cascade,
  apify_token text,
  updated_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
create policy user_settings_own on public.user_settings for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create trigger user_settings_updated before update on public.user_settings
  for each row execute function set_updated_at();

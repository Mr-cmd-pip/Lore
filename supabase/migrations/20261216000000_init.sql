-- Lore: initial schema.
-- Principles: owner-only by default; raw personal datasets are NOT stored here (only derived statistics);
-- OAuth tokens and share-link password hashes are never readable by client roles.

create extension if not exists pgcrypto with schema extensions;

-- ───────────── profiles & settings ─────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  created_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- 'private': nothing leaves the device. 'account': the user opted in to syncing recaps they choose.
  sync_mode text not null default 'private' check (sync_mode in ('private', 'account')),
  retention_days integer not null default 0 check (retention_days between 0 and 3650),
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  updated_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.user_settings (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────────── third-party connections (tokens are server-side only) ─────────────
create table public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('github', 'spotify', 'discord')),
  provider_account_id text not null,
  display_name text,
  scopes text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'expired', 'revoked', 'error')),
  access_token_enc text,   -- AES-GCM ciphertext written by the server; key lives in TOKEN_ENCRYPTION_KEY
  refresh_token_enc text,
  expires_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, provider)
);

-- ───────────── datasets: metadata + derived stats only ─────────────
create table public.datasets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('spotify', 'discord', 'github', 'custom')),
  label text not null check (char_length(label) <= 120),
  unit jsonb not null,
  source text not null check (source in ('file', 'api', 'oauth')),
  schema text,
  record_count integer not null default 0 check (record_count >= 0),
  first_ts timestamptz,
  last_ts timestamptz,
  derived jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  dataset_id uuid references public.datasets (id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  platform text not null,
  files text[] not null default '{}',
  added integer not null default 0,
  duplicates integer not null default 0,
  skipped integer not null default 0,
  schema text,
  error text,
  created_at timestamptz not null default now()
);

-- ───────────── recaps ─────────────
create table public.recaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 120),
  period jsonb not null,
  sources text[] not null,
  config jsonb not null default '{}'::jsonb,
  stats jsonb not null default '{}'::jsonb, -- derived snapshot used for cross-device viewing
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.recap_slides (
  id uuid primary key default gen_random_uuid(),
  recap_id uuid not null references public.recaps (id) on delete cascade,
  position integer not null check (position >= 0),
  kind text not null,
  source text,
  hidden boolean not null default false,
  unique (recap_id, position)
);

create table public.recap_preferences (
  recap_id uuid primary key references public.recaps (id) on delete cascade,
  palette text not null default 'signal',
  font text not null default 'grotesk',
  intensity text not null default 'full' check (intensity in ('full', 'calm', 'off')),
  pattern text not null default 'auto',
  extra jsonb not null default '{}'::jsonb
);

-- ───────────── public sharing ─────────────
create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  recap_id uuid not null references public.recaps (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[A-Za-z0-9_-]{16,64}$'),
  visibility text not null default 'unlisted' check (visibility in ('unlisted', 'public')),
  password_hash text,                 -- bcrypt via pgcrypto; never selectable by clients
  expires_at timestamptz,
  revoked_at timestamptz,
  approved_keys text[] not null,      -- exactly which statistics the owner approved
  approved_stats jsonb not null,      -- the derived values for those keys; the ONLY data a public viewer can see
  view_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index share_links_recap_idx on public.share_links (recap_id);
create index recaps_user_idx on public.recaps (user_id);
create index datasets_user_idx on public.datasets (user_id);

-- ───────────── row-level security ─────────────
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.connected_accounts enable row level security;
alter table public.datasets enable row level security;
alter table public.import_jobs enable row level security;
alter table public.recaps enable row level security;
alter table public.recap_slides enable row level security;
alter table public.recap_preferences enable row level security;
alter table public.share_links enable row level security;

-- default-deny for everyone, then grant narrowly
revoke all on all tables in schema public from anon, authenticated;

create policy profiles_select on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select, update (display_name) on public.profiles to authenticated;

create policy settings_select on public.user_settings for select to authenticated using (user_id = (select auth.uid()));
create policy settings_update on public.user_settings for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, update (sync_mode, retention_days, theme, updated_at) on public.user_settings to authenticated;

-- connected accounts: client may see non-secret columns and disconnect; tokens are written/read by the server only
create policy conn_select on public.connected_accounts for select to authenticated using (user_id = (select auth.uid()));
create policy conn_delete on public.connected_accounts for delete to authenticated using (user_id = (select auth.uid()));
grant select (id, user_id, provider, provider_account_id, display_name, scopes, status, expires_at, last_synced_at, created_at) on public.connected_accounts to authenticated;
grant delete on public.connected_accounts to authenticated;

create policy datasets_all on public.datasets for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.datasets to authenticated;

create policy jobs_all on public.import_jobs for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (dataset_id is null or exists (select 1 from public.datasets d where d.id = dataset_id and d.user_id = (select auth.uid()))));
grant select, insert, update, delete on public.import_jobs to authenticated;

create policy recaps_all on public.recaps for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.recaps to authenticated;

create policy slides_all on public.recap_slides for all to authenticated
  using (exists (select 1 from public.recaps r where r.id = recap_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.recaps r where r.id = recap_id and r.user_id = (select auth.uid())));
grant select, insert, update, delete on public.recap_slides to authenticated;

create policy prefs_all on public.recap_preferences for all to authenticated
  using (exists (select 1 from public.recaps r where r.id = recap_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.recaps r where r.id = recap_id and r.user_id = (select auth.uid())));
grant select, insert, update, delete on public.recap_preferences to authenticated;

-- share links: owners can list/revoke/delete (no hash column); creation goes through create_share_link()
create policy links_select on public.share_links for select to authenticated using (user_id = (select auth.uid()));
create policy links_update on public.share_links for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy links_delete on public.share_links for delete to authenticated using (user_id = (select auth.uid()));
grant select (id, recap_id, user_id, slug, visibility, expires_at, revoked_at, approved_keys, approved_stats, view_count, created_at) on public.share_links to authenticated;
grant update (revoked_at, expires_at, visibility) on public.share_links to authenticated;
grant delete on public.share_links to authenticated;

-- ───────────── functions ─────────────
create function public.create_share_link(
  p_recap_id uuid, p_visibility text, p_expires_at timestamptz, p_password text, p_approved_keys text[], p_approved_stats jsonb
) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := auth.uid();
  new_slug text;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.recaps where id = p_recap_id and user_id = uid) then
    raise exception 'recap not found' using errcode = '42501';
  end if;
  if p_expires_at is not null and p_expires_at <= now() then raise exception 'expiry must be in the future'; end if;
  if p_password is not null and char_length(p_password) < 6 then raise exception 'password too short'; end if;
  if coalesce(array_length(p_approved_keys, 1), 0) = 0 then raise exception 'nothing approved for publishing'; end if;
  new_slug := translate(encode(gen_random_bytes(18), 'base64'), '+/=', '-_');  -- 24 chars, 144 bits
  insert into public.share_links (recap_id, user_id, slug, visibility, password_hash, expires_at, approved_keys, approved_stats)
  values (p_recap_id, uid, new_slug, p_visibility, case when p_password is null then null else crypt(p_password, gen_salt('bf', 10)) end,
          p_expires_at, p_approved_keys, p_approved_stats);
  return new_slug;
end $$;

-- Public read path. Missing, revoked and expired links are indistinguishable (all NULL) so slugs can't be probed.
create function public.get_shared_recap(p_slug text, p_password text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare l public.share_links; r public.recaps;
begin
  select * into l from public.share_links where slug = p_slug;
  if not found or l.revoked_at is not null or (l.expires_at is not null and l.expires_at <= now()) then return null; end if;
  if l.password_hash is not null and (p_password is null or crypt(p_password, l.password_hash) <> l.password_hash) then
    return jsonb_build_object('locked', true);
  end if;
  select * into r from public.recaps where id = l.recap_id;
  update public.share_links set view_count = view_count + 1 where id = l.id;
  return jsonb_build_object('locked', false, 'name', r.name, 'visibility', l.visibility, 'keys', l.approved_keys, 'stats', l.approved_stats);
end $$;

-- Cloud data deletion. Auth account removal itself is done server-side with the admin API.
create function public.delete_my_cloud_data() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  delete from public.share_links where user_id = uid;
  delete from public.recaps where user_id = uid;
  delete from public.import_jobs where user_id = uid;
  delete from public.datasets where user_id = uid;
  delete from public.connected_accounts where user_id = uid;
  update public.user_settings set sync_mode = 'private', updated_at = now() where user_id = uid;
end $$;

revoke all on function public.create_share_link(uuid, text, timestamptz, text, text[], jsonb) from public, anon;
revoke all on function public.get_shared_recap(text, text) from public;
revoke all on function public.delete_my_cloud_data() from public, anon;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.create_share_link(uuid, text, timestamptz, text, text[], jsonb) to authenticated;
grant execute on function public.get_shared_recap(text, text) to anon, authenticated;
grant execute on function public.delete_my_cloud_data() to authenticated;

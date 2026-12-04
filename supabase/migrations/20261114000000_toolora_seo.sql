-- =====================================================================
-- Toolora — SEO management tables for the Admin Panel
--
-- Run once in Supabase → SQL Editor (or `supabase db push`).
-- Safe to re-run: every statement is idempotent.
--
-- Does NOT drop or recreate public.profiles and does NOT remove any
-- existing policy. It only:
--   * adds a helper is_toolora_admin()
--   * adds 4 SEO tables with RLS (public read, admin-only write)
--   * adds a trigger so nobody can change their own role/status from the app
--   * adds a "read own profile" policy ONLY if no SELECT policy exists yet
-- =====================================================================

-- ---------- helper: is the current user an active admin? ----------
-- SECURITY DEFINER so it can read profiles without recursive RLS checks.
create or replace function public.is_toolora_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role in ('super_admin', 'admin')
      and lower(p.status) = 'active'
  );
$$;

revoke all on function public.is_toolora_admin() from public;
grant execute on function public.is_toolora_admin() to anon, authenticated;

-- ---------- shared updated_at trigger ----------
create or replace function public.toolora_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

-- ---------- 1. Global SEO settings (single row, id = 1) ----------
create table if not exists public.seo_global_settings (
  id                    smallint primary key default 1 check (id = 1),
  site_name             text,
  default_title         text check (char_length(default_title) <= 120),
  default_description   text check (char_length(default_description) <= 320),
  default_og_image      text,
  twitter_handle        text,
  default_robots_index  boolean not null default true,
  default_robots_follow boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  updated_by            uuid references auth.users(id) on delete set null
);

insert into public.seo_global_settings (id) values (1) on conflict (id) do nothing;

-- ---------- 2. Page-specific SEO overrides (one row per route) ----------
-- NULL in any column = "use the default defined in code".
create table if not exists public.page_seo (
  route               text primary key check (route ~ '^/[a-z0-9/_-]*$'),
  page_name           text,
  page_type           text check (page_type in ('tool', 'blog', 'page')),
  seo_title           text check (char_length(seo_title) <= 120),
  meta_description    text check (char_length(meta_description) <= 320),
  primary_keyword     text,
  secondary_keywords  text[],
  related_keywords    text[],
  canonical_url       text check (canonical_url is null or canonical_url like 'https://www.toolora.click/%' or canonical_url = 'https://www.toolora.click'),
  robots_index        boolean,
  robots_follow       boolean,
  og_title            text,
  og_description      text,
  og_image            text,
  twitter_title       text,
  twitter_description text,
  twitter_image       text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  updated_by          uuid references auth.users(id) on delete set null
);

-- ---------- 3. Tool categories ----------
create table if not exists public.tool_categories (
  id         text primary key check (id ~ '^[a-z0-9-]+$'),
  title      text not null,
  icon       text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

insert into public.tool_categories (id, title, icon, sort_order) values
  ('image', 'Image Tools', '🖼️', 1),
  ('pdf', 'PDF Tools', '📄', 2),
  ('text', 'Text Tools', '📝', 3),
  ('calculators', 'Calculators', '🧮', 4),
  ('developer', 'Developer Tools', '💻', 5),
  ('converters', 'Converters', '🔄', 6)
on conflict (id) do nothing;

-- ---------- 4. Tool card settings (homepage grid) ----------
create table if not exists public.tool_settings (
  route       text primary key check (route ~ '^/[a-z0-9/_-]*$'),
  name        text,
  description text check (char_length(description) <= 200),
  category_id text references public.tool_categories(id) on update cascade on delete set null,
  visible     boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id) on delete set null
);

-- ---------- updated_at triggers ----------
do $$
declare t text;
begin
  foreach t in array array['seo_global_settings', 'page_seo', 'tool_categories', 'tool_settings'] loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.toolora_touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------- Row Level Security ----------
-- Anyone may READ (the public site and the build need these values; they
-- contain no private data). Only active admins may write.
do $$
declare t text;
begin
  foreach t in array array['seo_global_settings', 'page_seo', 'tool_categories', 'tool_settings'] loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists "%s public read" on public.%I', t, t);
    execute format('create policy "%s public read" on public.%I for select to anon, authenticated using (true)', t, t);

    execute format('drop policy if exists "%s admin insert" on public.%I', t, t);
    execute format('create policy "%s admin insert" on public.%I for insert to authenticated with check (public.is_toolora_admin())', t, t);

    execute format('drop policy if exists "%s admin update" on public.%I', t, t);
    execute format('create policy "%s admin update" on public.%I for update to authenticated using (public.is_toolora_admin()) with check (public.is_toolora_admin())', t, t);

    execute format('drop policy if exists "%s admin delete" on public.%I', t, t);
    execute format('create policy "%s admin delete" on public.%I for delete to authenticated using (public.is_toolora_admin())', t, t);
  end loop;
end $$;

grant select on public.seo_global_settings, public.page_seo, public.tool_categories, public.tool_settings to anon, authenticated;
grant insert, update, delete on public.seo_global_settings, public.page_seo, public.tool_categories, public.tool_settings to authenticated;

-- ---------- profiles hardening (existing table is kept as-is) ----------
-- 1) A signed-in user must be able to read their own profile so the admin
--    panel can check role/status. Added only if the table has no SELECT
--    policy yet, so your existing policies are untouched.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and cmd in ('SELECT', 'ALL')
  ) then
    create policy "profiles read own" on public.profiles
      for select to authenticated using (id = auth.uid());
  end if;
end $$;

-- 2) Role and status can only be changed by an active super_admin, or from
--    the SQL editor / service role (where auth.uid() is null). This blocks a
--    user from promoting themselves even if an UPDATE policy allows editing
--    their own row (e.g. full_name).
create or replace function public.toolora_protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.status is distinct from old.status)
     and auth.uid() is not null
     and not exists (
       select 1 from public.profiles p
       where p.id = auth.uid() and p.role = 'super_admin' and lower(p.status) = 'active'
     )
  then
    raise exception 'Only a super_admin can change role or status';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.toolora_protect_profile_role();

-- ---------- Check your admin account ----------
-- select id, full_name, role, status from public.profiles;
-- Expected: role = 'super_admin', status = 'Active' (case-insensitive).

-- 扩列 KUOLIE：初始数据库结构
-- 仅用于全新的 Supabase 项目。
-- 已有项目不要重复执行；不要删除或重建现有表。
-- 使用 Supabase Dashboard > SQL Editor 执行。

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 40),
  age smallint check (age is null or age between 13 and 120),
  region text check (region is null or char_length(region) <= 80),
  interests text[] not null default '{}'::text[],
  bio text not null default '' check (char_length(bio) <= 500),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (char_length(platform) between 1 and 30),
  value text not null check (char_length(value) between 1 and 200),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, platform)
);

create index if not exists profiles_public_region_idx
  on public.profiles (region)
  where is_public = true;

create index if not exists contacts_user_id_idx
  on public.contacts (user_id);

alter table public.profiles enable row level security;
alter table public.contacts enable row level security;

drop policy if exists "Public profiles are viewable and owners can view own" on public.profiles;
create policy "Public profiles are viewable and owners can view own"
on public.profiles for select to anon, authenticated
using (is_public = true or (select auth.uid()) = id);

drop policy if exists "Users can create own profile" on public.profiles;
create policy "Users can create own profile"
on public.profiles for insert to authenticated
with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
on public.profiles for delete to authenticated
using ((select auth.uid()) = id);

drop policy if exists "Public contacts are viewable and owners can view own" on public.contacts;
create policy "Public contacts are viewable and owners can view own"
on public.contacts for select to anon, authenticated
using (
  (select auth.uid()) = user_id
  or (
    is_public = true
    and exists (
      select 1 from public.profiles p
      where p.id = contacts.user_id and p.is_public = true
    )
  )
);

drop policy if exists "Users can create own contacts" on public.contacts;
create policy "Users can create own contacts"
on public.contacts for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own contacts" on public.contacts;
create policy "Users can update own contacts"
on public.contacts for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own contacts" on public.contacts;
create policy "Users can delete own contacts"
on public.contacts for delete to authenticated
using ((select auth.uid()) = user_id);

create or replace function public.kuolie_set_profiles_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists kuolie_profiles_updated_at on public.profiles;
create trigger kuolie_profiles_updated_at
before update on public.profiles
for each row execute function public.kuolie_set_profiles_updated_at();

grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.contacts to anon, authenticated;
grant insert, update, delete on public.profiles, public.contacts to authenticated;

-- KUOLIE admin foundation. Safe additive migration; does not alter existing profiles/contacts.
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null check (reason in ('harassment','sexual','impersonation','spam','scam','other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'pending' check (status in ('pending','reviewed','dismissed','actioned')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (reporter_id <> reported_user_id)
);
create index if not exists reports_status_created_idx on public.reports(status, created_at desc);
alter table public.reports enable row level security;
drop policy if exists "Users can submit own reports" on public.reports;
create policy "Users can submit own reports" on public.reports
for insert to authenticated with check ((select auth.uid()) = reporter_id);
revoke all on public.reports from anon, authenticated;
grant insert on public.reports to authenticated;

create table if not exists public.admin_logs (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id),
  action text not null check (char_length(action) between 1 and 80),
  target_user_id uuid references auth.users(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_logs_created_idx on public.admin_logs(created_at desc);
alter table public.admin_logs enable row level security;
revoke all on public.admin_logs from anon, authenticated;

-- KUOLIE global announcements and read receipts
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 2000),
  severity text not null default 'normal' check (severity in ('normal','important','urgent')),
  status text not null default 'published' check (status in ('draft','scheduled','published','withdrawn')),
  pinned boolean not null default false,
  publish_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index announcements_publication_idx on public.announcements(status,pinned desc,publish_at desc);
alter table public.announcements enable row level security;
create policy "Published announcements are public"
on public.announcements for select to anon, authenticated
using (status in ('published','scheduled') and publish_at<=now() and (expires_at is null or expires_at>now()));
grant select on public.announcements to anon, authenticated;

create table public.announcement_reads (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  unique(announcement_id,user_id)
);
create index announcement_reads_announcement_idx on public.announcement_reads(announcement_id);
alter table public.announcement_reads enable row level security;
revoke all on public.announcement_reads from anon;
grant select,insert on public.announcement_reads to authenticated;
create policy "Users can read own announcement receipts"
on public.announcement_reads for select to authenticated
using ((select auth.uid())=user_id);
create policy "Users can create own announcement receipts"
on public.announcement_reads for insert to authenticated
with check ((select auth.uid())=user_id);

grant all on public.announcements, public.announcement_reads to service_role;

-- Preserve moderation reports and administrator audit logs when an account is deleted.
-- Keep the historical record while clearing references to the deleted auth user.
alter table public.admin_logs
  drop constraint if exists admin_logs_target_user_id_fkey;
alter table public.admin_logs
  add constraint admin_logs_target_user_id_fkey
  foreign key (target_user_id) references auth.users(id) on delete set null;

alter table public.reports
  drop constraint if exists reports_reporter_id_fkey,
  drop constraint if exists reports_reported_user_id_fkey;
alter table public.reports
  alter column reporter_id drop not null,
  alter column reported_user_id drop not null;
alter table public.reports
  add constraint reports_reporter_id_fkey
  foreign key (reporter_id) references auth.users(id) on delete set null,
  add constraint reports_reported_user_id_fkey
  foreign key (reported_user_id) references auth.users(id) on delete set null;

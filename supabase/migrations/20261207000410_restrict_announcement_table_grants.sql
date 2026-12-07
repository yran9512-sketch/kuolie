-- Tighten announcement Data API privileges independently of RLS.
revoke all on public.announcements from anon, authenticated;
grant select on public.announcements to anon, authenticated;
revoke all on public.announcement_reads from anon, authenticated;
grant select, insert on public.announcement_reads to authenticated;
grant all on public.announcements, public.announcement_reads to service_role;

-- Sundial is Nik's alone (Nik, 29 Nov 2026: "hide Sundial from Nicolays view only I shuold be able to see it").
-- One check, used by the read policies, the sundial function and the app and web (which hide the tab and the card):
-- true only for Nik's login. The other owners of book N (and of S and T) no longer read Sundial's runs, checks or
-- inspections, and the sundial function answers only Nik's login (the scheduler keeps its own key).
create or replace function public.sundial_allowed() returns boolean
  language sql stable security definer set search_path = public
as $$ select coalesce(auth.uid() = '85dd190f-9381-4acf-b123-7f1f6f778947'::uuid, false) $$;
revoke execute on function public.sundial_allowed() from public, anon;
grant execute on function public.sundial_allowed() to authenticated;

drop policy if exists sundial_runs_owner_read on public.sundial_runs;
create policy sundial_runs_owner_read on public.sundial_runs for select to authenticated using (public.sundial_allowed());
drop policy if exists sundial_audits_owner_read on public.sundial_audits;
create policy sundial_audits_owner_read on public.sundial_audits for select to authenticated using (public.sundial_allowed());
drop policy if exists sundial_inspections_owner_read on public.sundial_inspections;
create policy sundial_inspections_owner_read on public.sundial_inspections for select to authenticated using (public.sundial_allowed());

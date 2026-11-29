-- Sundial is hidden from Nicolay's login only (Nik, 29 Nov 2026: "Hide the Sundial link only for Nicolay"; asked,
-- "Only the tab": he keeps the Home card with his own book's premium). Replaces 20261129210000's Nik-only check:
-- sundial_allowed() is true for every signed-in login except book-n's, and the read policies go back to the owners of
-- the book, less that login. The app and web hide the Sundial tab, page and the card's "Every rung" link with it.
create or replace function public.sundial_allowed() returns boolean
  language sql stable security definer set search_path = public
as $$ select auth.uid() is not null and auth.uid() <> '7aef71ea-857f-4021-b669-dc39a9f55a28'::uuid $$;
revoke execute on function public.sundial_allowed() from public, anon;
grant execute on function public.sundial_allowed() to authenticated;

drop policy if exists sundial_runs_owner_read on public.sundial_runs;
create policy sundial_runs_owner_read on public.sundial_runs for select to authenticated
  using (book_id in (select public.my_owned_books()) and public.sundial_allowed());
drop policy if exists sundial_audits_owner_read on public.sundial_audits;
create policy sundial_audits_owner_read on public.sundial_audits for select to authenticated
  using ('S' in (select public.my_owned_books()) and public.sundial_allowed());
drop policy if exists sundial_inspections_owner_read on public.sundial_inspections;
create policy sundial_inspections_owner_read on public.sundial_inspections for select to authenticated
  using ('S' in (select public.my_owned_books()) and public.sundial_allowed());

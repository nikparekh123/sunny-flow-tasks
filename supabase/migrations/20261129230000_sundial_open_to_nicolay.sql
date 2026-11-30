-- Sundial is open in full to Nicolay again (Nik, 29 Nov 2026: "my cousin wants to see Sundial keep it all available to
-- him dont hide anything"). Replaces 20261129220000's results-only check: sundial_allowed() is now true for every
-- signed-in login, so the sundial function sends his board with the orders (To buy, To sell, Close, the big drop), the
-- app and web show them, and he reads his own book's sundial_runs. The read policies stay as they are: runs by the
-- owners of the book, the audits and inspections (Nik's own checks of book S) by S's owners. Pushes still go to Nik only.
create or replace function public.sundial_allowed() returns boolean
  language sql stable security definer set search_path = public
as $$ select auth.uid() is not null $$;
revoke execute on function public.sundial_allowed() from public, anon;
grant execute on function public.sundial_allowed() to authenticated;

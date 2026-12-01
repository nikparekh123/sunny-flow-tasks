-- Sundial Controls (handoff 2026-12-01-controls-light §1): Nik tunes four settings a name without a code change, and
-- Sundial reads them on its next run. Only Nik's logins change them (Nik, 1 Dec 2026, question C2: "Only me"); the
-- sundial function checks that (an owner of book S) and writes with the service role, so no login writes here directly.
-- Every member of a book reads its names' values and history.
--   up        Safe up to: no loss on any rise up to it at any close in the next 5 sessions (0.20 = +20%)
--   puts      puts sold on each new expiry
--   put_cap   the most sold puts open (null: no limit, or on a name capped by a share target)
--   target    TLT: the shares still wanted; its put cap is (target - shares held) / 100 (Nik, 1 Dec: TLT is in Controls)
--   expiries  how many expiries carry sold calls at once (3 for Mon/Wed/Fri names, 1 for the Friday names today)
-- A name Sundial does not cover yet (Amazon, Microsoft) gets a row when Nik first saves it; Sundial only acts on the
-- names in its own list, so a saved value waits there until the name is set up.
begin;

create table if not exists public.sundial_controls (
  ticker     text primary key,
  book_id    text not null references public.books (id),
  up         numeric not null check (up > 0 and up < 1),
  puts       int not null check (puts >= 0),
  put_cap    int check (put_cap >= 0),
  target     int check (target >= 0),
  expiries   int not null check (expiries between 1 and 8),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table if not exists public.sundial_control_log (
  id       bigserial primary key,
  ticker   text not null,
  book_id  text not null references public.books (id),
  control  text not null,
  was      text not null,
  now_is   text not null,
  at       timestamptz not null default now(),
  by_user  uuid,
  by_name  text not null
);
create index if not exists sundial_control_log_ticker_at on public.sundial_control_log (ticker, at desc);

alter table public.sundial_controls enable row level security;
alter table public.sundial_control_log enable row level security;
drop policy if exists sundial_controls_read on public.sundial_controls;
create policy sundial_controls_read on public.sundial_controls for select to authenticated
  using (book_id in (select public.my_books()));
drop policy if exists sundial_control_log_read on public.sundial_control_log;
create policy sundial_control_log_read on public.sundial_control_log for select to authenticated
  using (book_id in (select public.my_books()));
revoke insert, update, delete on public.sundial_controls, public.sundial_control_log from anon, authenticated;

-- Today's values, as Sundial had them in code (sundial/index.ts NAMES, 27 to 29 Nov 2026).
insert into public.sundial_controls (ticker, book_id, up, puts, put_cap, target, expiries) values
  -- Sunny's Friday names have no put cap (null with no target = no limit; the code had 1000)
  ('NFLX', 'S', 0.15, 10, null, null, 1),
  ('UBER', 'S', 0.15, 10, null, null, 1),
  ('BABA', 'S', 0.20, 4, null, null, 1),
  ('LULU', 'S', 0.17, 6, null, null, 1),
  ('NKE',  'S', 0.11, 5, null, null, 1),
  ('NVDA', 'N', 0.20, 2, 30, null, 3),
  ('SPCX', 'N', 0.20, 2, 30, null, 3),
  ('TLT',  'N', 0.065, 10, null, 5000, 1)
on conflict (ticker) do nothing;

commit;

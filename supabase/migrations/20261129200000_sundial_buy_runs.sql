-- Stay-long buys (Nik, 29 Nov 2026; _shared/staylong.ts): Sundial saves a 'buy' run the first time a day NVDA crosses
-- the rally or dip line (saved even when a limit blocks the buy, so the day is worked out once), and pushes once.
-- Owners of the book read it like the other runs (it says what to trade).
alter table public.sundial_runs drop constraint if exists sundial_runs_kind_check;
alter table public.sundial_runs add constraint sundial_runs_kind_check check (kind in ('plan', 'drop', 'buy'));

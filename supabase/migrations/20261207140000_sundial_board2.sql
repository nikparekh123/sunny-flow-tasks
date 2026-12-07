-- Sundial board (handoff 2026-12-07): per-ticker Size, a saved-only Expiries pick, a 10 s board cache, "since" times
--   size           NVDA and SpaceX: 1/3, 1/2, 3/4, full or 0.75sd (a third at 0.75 SD); saved only for the other names
--   expiries_pick  the Friday names' Expiries pick (2, 3 or 4), saved only (their sales stay one Friday at a time);
--                  the daily names keep theirs in `expiries`, which acts
alter table public.sundial_controls
  add column if not exists size text check (size in ('1/3', '1/2', '3/4', 'full', '0.75sd')),
  add column if not exists expiries_pick int check (expiries_pick between 2 and 4);

-- the board for an account, kept 9 seconds so the phone and the web share one build (the function's service key only)
create table if not exists public.sundial_board_cache (
  key  text primary key,
  at   timestamptz not null default now(),
  body jsonb not null
);
alter table public.sundial_board_cache enable row level security;

-- when a card first showed today (Buy now's "Since 12:31 PM")
create table if not exists public.sundial_seen (
  day date not null,
  key text not null,
  at  timestamptz not null default now(),
  primary key (day, key)
);
alter table public.sundial_seen enable row level security;

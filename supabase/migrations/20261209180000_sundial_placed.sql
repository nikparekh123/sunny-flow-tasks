-- Sundial To do (handoff 2026-12-09 §3.5, §3.6): Nik's Placed taps, kept until IBKR shows the trade, so the phone and the
-- web agree on a waiting row. One row per tap; Undo / Not placed end it, a newer trade of that kind on the name clears it.
--   row_key    '<ticker>:<kind>', kind sell | buy | back | time (one To do row per name per action)
--   basis      the name's newest trade of that kind when tapped (created_at, as text); a newer one = IBKR shows it
--   wait_from  when the 10 minutes started (Keep waiting restarts them; `again` then reads "Still waiting")
--   snap       the row as it was tapped, shown while waiting even if the suggestion moves meanwhile
create table if not exists public.sundial_placed (
  id         bigserial primary key,
  day        date not null,
  book_id    text not null,
  ticker     text not null,
  row_key    text not null,
  basis      text,
  title      text not null,
  snap       jsonb not null default '{}'::jsonb,
  placed_at  timestamptz not null default now(),
  wait_from  timestamptz not null default now(),
  again      boolean not null default false,
  state      text not null default 'wait' check (state in ('wait', 'seen', 'undone', 'notplaced')),
  seen_at    timestamptz,
  by_user    uuid
);
create index if not exists sundial_placed_day_idx on public.sundial_placed (day, state);
-- the function's service key only
alter table public.sundial_placed enable row level security;

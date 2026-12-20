-- 20 Dec 2026: the index hedge (Nik's rule: short QQQ for 20 sessions after a QQQ -3% day, ~600 sh).
-- A short in QQQ, SPY or IWM and its buy-back land here, not in share_sells / share_lots, so the hedge is never
-- read as a holding (a buy-back used to come in as 600 new shares he did not own). ibkr-flex-sync writes it
-- (service role); members of a book can read their book's rows.
begin;
create table public.hedge_trades (
  id             uuid primary key default gen_random_uuid(),
  book_id        text not null,
  ticker         text not null,
  side           text not null check (side in ('short', 'cover')),
  quantity       integer not null check (quantity > 0),
  price          numeric not null,
  trade_date     date not null,
  executed_at    timestamptz,
  realized_pl    numeric,
  source         text not null default 'ibkr_flex',
  ibkr_trade_id  text,
  last_synced_at timestamptz,
  voided_at      timestamptz,
  created_at     timestamptz not null default now()
);
create unique index hedge_trades_ibkr_trade_id_uniq on public.hedge_trades (ibkr_trade_id) where ibkr_trade_id is not null;
create index hedge_trades_book_date_idx on public.hedge_trades (book_id, trade_date);
alter table public.hedge_trades enable row level security;
revoke all on public.hedge_trades from anon, authenticated;
grant select on public.hedge_trades to authenticated;
create policy "hedge_trades: own books read" on public.hedge_trades
  for select to authenticated using (book_id in (select my_books()));
comment on table public.hedge_trades is
  'Index hedge trades (a short in QQQ, SPY or IWM and its buy-back), kept out of share_lots/share_sells so the hedge is never counted as a holding. Written by ibkr-flex-sync only.';
commit;

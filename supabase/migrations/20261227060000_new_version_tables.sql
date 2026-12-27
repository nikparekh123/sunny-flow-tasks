-- New version, step 1 (27 Dec 2026): the clean set of tables. Add-only: no existing table is changed and nothing in
-- today's app, website or server reads these. Undo: drop the tables named here.
-- An "account" on screen is a book_id: S = Sunny, N = Nicolay, T = Together (always the sum of the two, never stored).

-- ── The book, day by day ────────────────────────────────────────────────────────────────────────────────────────────
create table public.account_days (
  book_id text not null references public.books(id), day date not null,
  value numeric not null, start_value numeric not null, moved_in numeric not null default 0,
  made numeric generated always as (value - start_value - moved_in) stored,
  dividends numeric not null default 0, interest numeric not null default 0, fees numeric not null default 0,
  cash numeric, market_open boolean not null default true, legs_gap numeric, updated_at timestamptz not null default now(),
  primary key (book_id, day));
comment on table public.account_days is 'One row a day per account, from IBKR''s own daily report. made = change in value less money moved in. made = sum(leg_days.made) + dividends + interest + fees; legs_gap is what is left over and must be 0. dividends count on the ex-date. fees = what is not already inside leg_days.made.';

create table public.leg_days (
  book_id text not null references public.books(id), day date not null, ticker text not null,
  leg text not null check (leg in ('shares','calls_bought','calls_sold','puts_bought','puts_sold','hedge')),
  qty numeric not null default 0, value numeric not null default 0, cash numeric not null default 0, fees numeric not null default 0,
  made numeric not null default 0, realized numeric not null default 0,
  unrealized numeric generated always as (made - realized) stored, updated_at timestamptz not null default now(),
  primary key (book_id, day, ticker, leg));
create index leg_days_ticker on public.leg_days (book_id, ticker, day);
comment on table public.leg_days is 'One row a day per account, company and part. value = worth at the close (IBKR''s price). cash = money in (+) or out (-) from that day''s trades, after option fees. made = change in value + cash. realized is IBKR''s own; unrealized = made - realized, so the two always add up. On a day options turn into shares, profit moves between two parts of one company.';

create table public.account_ticks (
  book_id text not null references public.books(id), at timestamptz not null,
  value numeric not null, made numeric not null, shares numeric not null default 0, calls_bought numeric not null default 0,
  calls_sold numeric not null default 0, puts_bought numeric not null default 0, puts_sold numeric not null default 0,
  hedge numeric not null default 0, by_company jsonb, primary key (book_id, at));
comment on table public.account_ticks is 'The account through the day, every 5 minutes in market hours. made = since the last close. by_company (every half hour) = {ticker: {part: made}}.';

-- ── The hedge ───────────────────────────────────────────────────────────────────────────────────────────────────────
create table public.hedge_periods (
  id bigint generated always as identity primary key, book_id text not null references public.books(id), ticker text not null,
  asked_delta numeric, fell_on date, started_on date not null, reset_on date, planned_end date, ended_on date,
  made numeric, stocks_made numeric, note text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index hedge_periods_book on public.hedge_periods (book_id, started_on desc);
create table public.hedge_checks (
  id bigint generated always as identity primary key, book_id text not null references public.books(id), at timestamptz not null default now(),
  woke_by text[] not null, hedge_delta numeric, asked_delta numeric, best_match text, tried jsonb, steps jsonb,
  answer text not null check (answer in ('close','keep','add')), why text);
create index hedge_checks_book on public.hedge_checks (book_id, at desc);

-- ── Companies, prices, views ────────────────────────────────────────────────────────────────────────────────────────
create table public.companies (
  ticker text primary key, name text not null, kind text not null default 'stock' check (kind in ('stock','etf')),
  industry text, sector text, sector_etf text, rivals text[], outside_id text, has_options boolean, listed_on date,
  in_planner boolean not null default false, added_by uuid, added_at timestamptz not null default now(), updated_at timestamptz not null default now());
comment on table public.companies is 'Every company or fund the app knows: held, picked in the Planner, a rival, or a sector fund. One name, one place.';
create table public.prices_daily (
  ticker text not null, day date not null, open numeric, high numeric, low numeric, close numeric not null, volume numeric,
  source text not null, primary key (ticker, day));
create index prices_daily_day on public.prices_daily (day);
comment on table public.prices_daily is 'One price a day per ticker, trading days only. Takes over from daily_closes and ticker_bars.';
create table public.view_ranges (
  view text primary key check (view in ('extremely_bullish','bullish','neutral','bearish','extremely_bearish')),
  ord smallint not null, keep_low numeric not null, keep_high numeric not null, updated_at timestamptz not null default now());
comment on table public.view_ranges is 'Delta to keep for each view, percent of the shares. Nik''s numbers, he can change them.';
insert into public.view_ranges (view, ord, keep_low, keep_high) values
  ('extremely_bullish',1,50,70),('bullish',2,30,50),('neutral',3,15,30),('bearish',4,0,15),('extremely_bearish',5,-30,0);
create table public.views (
  ticker text primary key references public.companies(ticker) on update cascade, view text references public.view_ranges(view),
  fair_low numeric, fair_high numeric, buy_price numeric, fair_from text check (fair_from in ('nik','report')),
  updated_by uuid, updated_at timestamptz not null default now(), check (fair_low is null or fair_high is null or fair_low <= fair_high));
create table public.view_log (
  id bigint generated always as identity primary key, ticker text not null, at timestamptz not null default now(), by uuid, was jsonb, now jsonb);
create index view_log_ticker on public.view_log (ticker, at desc);
create function public.views_log() returns trigger language plpgsql security definer set search_path = '' as $f$
begin
  new.updated_at := now(); new.updated_by := coalesce(auth.uid(), new.updated_by);
  if tg_op = 'INSERT' then insert into public.view_log (ticker, by, now) values (new.ticker, new.updated_by, to_jsonb(new));
  elsif (old.view, old.fair_low, old.fair_high, old.buy_price) is distinct from (new.view, new.fair_low, new.fair_high, new.buy_price)
    then insert into public.view_log (ticker, by, was, now) values (new.ticker, new.updated_by, to_jsonb(old), to_jsonb(new)); end if;
  return new;
end $f$;
revoke execute on function public.views_log() from public, anon, authenticated;
create trigger views_log before insert or update on public.views for each row execute function public.views_log();

-- ── Bets and links ──────────────────────────────────────────────────────────────────────────────────────────────────
create table public.bets_days (
  book_id text not null references public.books(id), day date not null, score numeric not null, correlation numeric, bets jsonb,
  primary key (book_id, day));
comment on table public.bets_days is 'Real bets, one row a day per account (T allowed here: the score of two accounts is not a sum). bets = [{name, tickers, share}].';
create table public.links (
  ticker text not null, moves_with text not null, day date not null, beta numeric, strength numeric, days_used integer,
  primary key (ticker, moves_with));
comment on table public.links is 'How a company, bet or the book moves with an index, rate, metal, oil or the dollar. Worked out each night, latest only.';

-- ── The outside world ───────────────────────────────────────────────────────────────────────────────────────────────
create table public.outside_series (
  id text primary key, name text not null, source text not null, source_id text, unit text, every text, note text, updated_at timestamptz not null default now());
create table public.outside_values (
  series_id text not null references public.outside_series(id) on delete cascade, period date not null, value numeric,
  prior numeric, forecast numeric, first_printed numeric, released_at timestamptz, updated_at timestamptz not null default now(),
  primary key (series_id, period));
create table public.company_reports (
  id bigint generated always as identity primary key, ticker text, report_date date, file_path text not null, file_hash text unique,
  status text not null default 'new' check (status in ('new','read','could_not_read')), problem text,
  added_at timestamptz not null default now(), read_at timestamptz);
create index company_reports_ticker on public.company_reports (ticker, report_date desc);
create table public.report_facts (
  report_id bigint not null references public.company_reports(id) on delete cascade, part text not null, item text not null,
  period text not null default '', value numeric, unit text, words text, page integer, primary key (report_id, part, item, period));

-- ── People, letters, messages ───────────────────────────────────────────────────────────────────────────────────────
create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade, hide_amounts boolean not null default false,
  cards_show text not null default 'fair' check (cards_show in ('fair','delta')), notify jsonb not null default '{}'::jsonb,
  activity_read_at timestamptz, updated_at timestamptz not null default now());
create table public.notes (
  id uuid primary key default gen_random_uuid(), book_id text not null references public.books(id), ticker text not null, text text not null,
  created_by uuid default auth.uid(), created_at timestamptz not null default now(), done_at timestamptz, removed_at timestamptz);
create index notes_open on public.notes (book_id, ticker) where done_at is null and removed_at is null;
create table public.goals (
  id bigint generated always as identity primary key, book_id text not null references public.books(id), kind text not null,
  target numeric not null, for_period text, reached_at timestamptz, created_at timestamptz not null default now());
create table public.notices (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, book_id text references public.books(id),
  kind text not null, ticker text, title text not null, body text, opens text, once_key text, created_at timestamptz not null default now(),
  hold_until timestamptz, sent_at timestamptz, read_at timestamptz, unique (user_id, once_key));
create index notices_user on public.notices (user_id, created_at desc);
create index notices_waiting on public.notices (created_at) where sent_at is null;
create table public.letters (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, book_id text not null references public.books(id),
  kind text not null check (kind in ('morning','weekend')), version text not null check (version in ('own','client')), for_day date not null,
  subject text not null, html text, plain text, facts jsonb, status text not null default 'made' check (status in ('made','sent','failed')),
  problem text, provider_id text, created_at timestamptz not null default now(), sent_at timestamptz, unique (user_id, book_id, kind, for_day));
create table public.devices (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, kind text not null check (kind in ('phone','computer')),
  label text, key_hash text not null unique, approved_at timestamptz, approved_from uuid references public.devices(id) on delete set null,
  blocked_at timestamptz, last_seen_at timestamptz, created_at timestamptz not null default now());
create index devices_user on public.devices (user_id);
create table public.login_requests (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, device_id uuid references public.devices(id) on delete cascade,
  number smallint not null, asked_at timestamptz not null default now(), ends_at timestamptz not null, answered_at timestamptz,
  answer text check (answer in ('yes','no')), answered_from uuid references public.devices(id) on delete set null, used_at timestamptz);
create index login_requests_user on public.login_requests (user_id, asked_at desc);
create table public.login_log (
  id bigint generated always as identity primary key, user_id uuid, at timestamptz not null default now(), what text not null, device_id uuid, detail jsonb);
create index login_log_user on public.login_log (user_id, at desc);
create table public.search_fails (
  id bigint generated always as identity primary key, at timestamptz not null default now(), user_id uuid, words text not null, why text);

-- ── Speed: each page's data, ready to send ──────────────────────────────────────────────────────────────────────────
create table public.pages (
  book_id text not null references public.books(id), page text not null, data jsonb not null, stamp text not null,
  built_at timestamptz not null default now(), primary key (book_id, page)) with (fillfactor = 70);
comment on table public.pages is 'One small ready package per account and page (home, sundial, forecast, planner, performance, company:AVGO). stamp changes only when the data does, so a phone can ask "anything new?" and get nothing back.';

-- ── Every trade in one place (reads the four trade tables that the IBKR sync fills) ─────────────────────────────────
create view public.trades with (security_invoker = true) as
  select o.id, o.book_id, o.trade_date as day, o.executed_at as at, upper(trim(o.ticker)) as ticker, o.option_type as kind, o.strike, o.expiry,
    case when (o.action='open') = (o.direction='long') then 'bought' else 'sold' end as side, o.action = 'open' as opens,
    case when upper(trim(o.ticker))='QQQ' then 'hedge' else o.option_type || case o.direction when 'long' then 's_bought' else 's_sold' end end as leg,
    o.contracts::numeric as qty, 100 as multiplier, o.premium as price,
    coalesce(o.net_cash, case when (o.action='open')=(o.direction='short') then 1 else -1 end * o.premium * o.contracts * 100) as cash,
    coalesce(o.commission,0) as fees, o.realized_pl as realized, o.closed_via, o.source
  from public.option_trades o where o.voided_at is null
  union all
  select l.id, l.book_id, l.acquired_date, l.executed_at, upper(trim(l.ticker)), 'share', null, null, 'bought', true, 'shares',
    l.qty_original, 1, l.cost_per_share, -l.qty_original*l.cost_per_share, 0, l.realized_pl, null, l.source
  from public.share_lots l where l.voided_at is null
  union all
  select s.id, s.book_id, s.trade_date, s.executed_at, upper(trim(s.ticker)), 'share', null, null, 'sold', false, 'shares',
    s.quantity, 1, s.price, s.quantity*s.price, 0, s.realized_pl, null, s.source
  from public.share_sells s where s.voided_at is null
  union all
  select h.id, h.book_id, h.trade_date, h.executed_at, upper(trim(h.ticker)), 'share', null, null, case h.side when 'short' then 'sold' else 'bought' end, h.side='short', 'hedge',
    h.quantity, 1, h.price, case h.side when 'short' then 1 else -1 end*h.quantity*h.price, 0, h.realized_pl, null, h.source
  from public.hedge_trades h where h.voided_at is null;

-- ── Who may read what ───────────────────────────────────────────────────────────────────────────────────────────────
do $$ declare t text; begin
  foreach t in array array['account_days','leg_days','account_ticks','hedge_periods','hedge_checks','companies','prices_daily','view_ranges','views','view_log','bets_days','links',
    'outside_series','outside_values','company_reports','report_facts','user_settings','notes','goals','notices','letters','devices','login_requests','login_log','search_fails','pages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  foreach t in array array['account_days','leg_days','account_ticks','hedge_periods','hedge_checks','bets_days','notes','goals','pages'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "own accounts read" on public.%I for select to authenticated using (book_id in (select public.my_books()))', t);
  end loop;
  foreach t in array array['companies','prices_daily','view_ranges','views','links','outside_series','outside_values','company_reports','report_facts'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (exists (select 1 from public.book_members m where m.user_id = (select auth.uid())))', t);
  end loop;
  foreach t in array array['user_settings','notices','letters','devices'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "own rows read" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;
grant insert, update on public.user_settings to authenticated;
create policy "own row add" on public.user_settings for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own row change" on public.user_settings for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (read_at) on public.notices to authenticated;
create policy "own rows mark read" on public.notices for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant insert, update on public.notes, public.goals to authenticated;
create policy "owners add" on public.notes for insert to authenticated with check (book_id in (select public.my_owned_books()));
create policy "owners change" on public.notes for update to authenticated using (book_id in (select public.my_owned_books())) with check (book_id in (select public.my_owned_books()));
create policy "owners add" on public.goals for insert to authenticated with check (book_id in (select public.my_owned_books()));
create policy "owners change" on public.goals for update to authenticated using (book_id in (select public.my_owned_books())) with check (book_id in (select public.my_owned_books()));
grant insert, update on public.views to authenticated; grant update on public.view_ranges to authenticated;
create policy "Nik adds" on public.views for insert to authenticated with check ((select public.is_book_s_owner()));
create policy "Nik changes" on public.views for update to authenticated using ((select public.is_book_s_owner())) with check ((select public.is_book_s_owner()));
create policy "Nik changes" on public.view_ranges for update to authenticated using ((select public.is_book_s_owner())) with check ((select public.is_book_s_owner()));
-- devices (key_hash hidden), login_requests, login_log, view_log and search_fails: the server only.
revoke select on public.devices from authenticated;
grant select (id, user_id, kind, label, approved_at, blocked_at, last_seen_at, created_at) on public.devices to authenticated;
revoke all on public.trades from anon;

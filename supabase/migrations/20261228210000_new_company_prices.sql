-- A company bought just now gets its whole price history on its first evening, not only the last week (CrowdStrike, 28 Dec 2026).
CREATE OR REPLACE FUNCTION public.fill_prices_daily(p_from date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer; begin
  -- A company bought just now has no history here yet: its whole history comes in with its first bars.
  -- Official closes first (the day's bar, then IBKR's price), our own saved close only where neither exists. A bar's stamp is
  -- read as a UTC date: since 7 Dec 2026 the provider stamps some bars before midnight New York, which read a day early.
  with c as (
    select b.ticker t, (to_timestamp((x->>0)::bigint/1000) at time zone 'UTC')::date d, (x->>1)::numeric o, (x->>2)::numeric h, (x->>3)::numeric l, (x->>4)::numeric c, (x->>5)::numeric v, 'bar' s, 1 p
      from public.ticker_bars b, jsonb_array_elements(b.bars) x
    union all select upper(trim(symbol)), report_date, null, null, null, mark_price, null, 'ibkr', 2 from public.account_positions_daily where asset_category='STK' and mark_price>0 and report_date>=p_from
    union all select ticker, date, null, null, null, close_price, null, 'saved', 3 from public.daily_closes where close_price>0 and date>=p_from),
  k as (select distinct on (t,d) * from c where (d>=p_from or (s='bar' and not exists (select 1 from public.prices_daily q where q.ticker=t and q.day<p_from-60))) and d < (now() at time zone 'America/New_York')::date + case when (now() at time zone 'America/New_York')::time > '17:00' then 1 else 0 end
      and extract(isodow from d)<6 and not (t='SPCX' and d<'2026-06-12') and not exists (select 1 from public.market_calendar m where m.date=d and m.kind='closed') order by t,d,p)
  insert into public.prices_daily as pd (ticker, day, open, high, low, close, volume, source) select t,d,o,h,l,c,v,s from k
  on conflict (ticker, day) do update set open=excluded.open, high=excluded.high, low=excluded.low, close=excluded.close, volume=excluded.volume, source=excluded.source
    where excluded.source<>'saved' and (pd.source, pd.close) is distinct from (excluded.source, excluded.close) and not (pd.source='bar' and excluded.source='ibkr');
  get diagnostics n = row_count; return n;
end $function$

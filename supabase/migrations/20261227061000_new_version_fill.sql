-- New version, step 2 (27 Dec 2026): fill the new tables from IBKR's records and keep them up to date. Reads the old
-- tables, writes only the new ones. A finished week never changes: the daily run touches the last 10 days only.
create function public.fill_leg_days(p_from date) returns integer language plpgsql security definer set search_path = '' as $f$
declare n integer; begin
  delete from public.leg_days where day >= p_from;
  with ds as (select distinct book_id b, report_date d from public.account_positions_daily
         union select book_id, report_date from public.account_daily where report_date >= '2026-09-01'),
  dd as (select b, d, lag(d) over (partition by b order by d) pd from ds),
  p as (select book_id b, report_date d, t, case when kind='share' and q<0 and t in ('QQQ','SPY','IWM') then 'hedge' when kind<>'share' and t='QQQ' then 'hedge'
      when kind='share' then 'shares' else kind||case when q>0 then 's_bought' else 's_sold' end end leg, sum(q) q, sum(v) v
    from (select book_id, report_date, upper(trim(coalesce(nullif(underlying,''),symbol))) t, case put_call when 'C' then 'call' when 'P' then 'put' else 'share' end kind,
      position q, position_value v from public.account_positions_daily where position<>0 and report_date >= p_from - 15) z group by 1,2,3,4),
  t as (select dd.b, dd.d, tr.ticker t, tr.leg, sum(tr.cash) c, sum(tr.fees) f, sum(coalesce(tr.realized,0)) r
    from dd join public.trades tr on tr.book_id=dd.b and tr.day>dd.pd and tr.day<=dd.d and tr.source<>'seed' where dd.d >= p_from group by 1,2,3,4),
  ks as (select b,d,t,leg from p where d>=p_from union select b,d,t,leg from t union select dd.b,dd.d,p.t,p.leg from dd join p on p.b=dd.b and p.d=dd.pd where dd.d>=p_from)
  insert into public.leg_days (book_id, day, ticker, leg, qty, value, cash, fees, made, realized)
  select ks.b, ks.d, ks.t, ks.leg, coalesce(p.q,0), coalesce(p.v,0), coalesce(t.c,0), coalesce(t.f,0), coalesce(p.v,0)-coalesce(pv.v,0)+coalesce(t.c,0), coalesce(t.r,0)
  from ks join dd on dd.b=ks.b and dd.d=ks.d and dd.pd is not null
   left join p on (p.b,p.d,p.t,p.leg)=(ks.b,ks.d,ks.t,ks.leg) left join p pv on (pv.b,pv.d,pv.t,pv.leg)=(ks.b,dd.pd,ks.t,ks.leg) left join t on (t.b,t.d,t.t,t.leg)=(ks.b,ks.d,ks.t,ks.leg)
  where not exists (select 1 from public.market_calendar m where m.date=ks.d and m.kind='closed') or coalesce(t.c,0)<>0 or coalesce(p.v,0)<>coalesce(pv.v,0);
  get diagnostics n = row_count; return n;
end $f$;

create function public.fill_account_days(p_from date) returns integer language plpgsql security definer set search_path = '' as $f$
declare n integer; begin
  insert into public.account_days (book_id, day, value, start_value, moved_in, dividends, interest, fees, cash, market_open, legs_gap, updated_at)
  select a.b, a.d, a.nav, a.sv, a.dep, a.nav-a.sv-a.dep-a.mtm-a.i-a.c-a.f, a.i, a.c+a.f-coalesce(l.f,0), a.cash,
    not exists (select 1 from public.market_calendar m where m.date=a.d and m.kind='closed'), round(a.mtm+coalesce(l.f,0)-coalesce(l.made,0),2), now()
  from (select book_id b, report_date d, sum(nav) nav, sum(starting_value) sv, sum(coalesce(deposits_withdrawals,0)) dep, sum(coalesce(mtm,0)) mtm,
      sum(coalesce(interest,0)+coalesce(change_in_interest_accruals,0)) i, sum(coalesce(commissions,0)) c, sum(coalesce(other_fees,0)) f, sum(cash) cash
    from public.account_daily where report_date>=p_from group by 1,2) a
  left join (select book_id b, day d, sum(made) made, sum(fees) f from public.leg_days where day>=p_from group by 1,2) l on l.b=a.b and l.d=a.d
  where a.d >= case a.b when 'S' then date '2026-09-01' else date '2026-10-29' end
  on conflict (book_id, day) do update set value=excluded.value, start_value=excluded.start_value, moved_in=excluded.moved_in, dividends=excluded.dividends,
    interest=excluded.interest, fees=excluded.fees, cash=excluded.cash, market_open=excluded.market_open, legs_gap=excluded.legs_gap, updated_at=now();
  get diagnostics n = row_count; return n;
end $f$;

create function public.fill_prices_daily(p_from date) returns integer language plpgsql security definer set search_path = '' as $f$
declare n integer; begin
  -- Official closes first (the day's bar, then IBKR's price), our own saved close only where neither exists. A bar's stamp is
  -- read as a UTC date: since 7 Dec 2026 the provider stamps some bars before midnight New York, which read a day early.
  with c as (
    select b.ticker t, (to_timestamp((x->>0)::bigint/1000) at time zone 'UTC')::date d, (x->>1)::numeric o, (x->>2)::numeric h, (x->>3)::numeric l, (x->>4)::numeric c, (x->>5)::numeric v, 'bar' s, 1 p
      from public.ticker_bars b, jsonb_array_elements(b.bars) x
    union all select upper(trim(symbol)), report_date, null, null, null, mark_price, null, 'ibkr', 2 from public.account_positions_daily where asset_category='STK' and mark_price>0 and report_date>=p_from
    union all select ticker, date, null, null, null, close_price, null, 'saved', 3 from public.daily_closes where close_price>0 and date>=p_from),
  k as (select distinct on (t,d) * from c where d>=p_from and d < (now() at time zone 'America/New_York')::date + case when (now() at time zone 'America/New_York')::time > '17:00' then 1 else 0 end
      and extract(isodow from d)<6 and not (t='SPCX' and d<'2026-06-12') and not exists (select 1 from public.market_calendar m where m.date=d and m.kind='closed') order by t,d,p)
  insert into public.prices_daily as pd (ticker, day, open, high, low, close, volume, source) select t,d,o,h,l,c,v,s from k
  on conflict (ticker, day) do update set open=excluded.open, high=excluded.high, low=excluded.low, close=excluded.close, volume=excluded.volume, source=excluded.source
    where excluded.source<>'saved' and (pd.source, pd.close) is distinct from (excluded.source, excluded.close) and not (pd.source='bar' and excluded.source='ibkr');
  get diagnostics n = row_count; return n;
end $f$;

create function public.new_version_daily(p_days integer default 10) returns text language plpgsql security definer set search_path = '' as $f$
declare f date := (now() at time zone 'America/New_York')::date - p_days; a integer; b integer; c integer; begin
  a := public.fill_leg_days(f); b := public.fill_account_days(f); c := public.fill_prices_daily(f);
  update public.hedge_periods h set made = x.hedge, stocks_made = x.stocks, updated_at = now()
    from (select h2.id, sum(l.made) filter (where l.leg='hedge') hedge, sum(l.made) filter (where l.leg<>'hedge') stocks
      from public.hedge_periods h2 join public.leg_days l on l.day>=h2.started_on and l.day<=coalesce(h2.ended_on, 'infinity'::date) group by 1) x where x.id=h.id and h.ended_on is null;
  return format('%s leg rows, %s account days, %s prices', a, b, c);
end $f$;

-- What is held right now, priced live: IBKR's last report plus every trade since.
create view public.holdings_now with (security_invoker = true) as
with base as (select book_id, max(report_date) d from public.account_positions_daily group by 1),
px as (select distinct on (o.ticker, o.option_type, o.strike, o.expiry) upper(trim(o.ticker)) t, o.option_type kind, o.strike k, o.expiry e, g.last_mark m, g.delta, g.iv, g.captured_at at
  from public.option_greeks_live g join public.option_trades o on o.id=g.option_trade_id where g.last_mark is not null order by o.ticker, o.option_type, o.strike, o.expiry, g.captured_at desc),
pr as (select book_id, t, kind, k, e, case when kind='share' and q<0 and t in ('QQQ','SPY','IWM') then 'hedge' when kind<>'share' and t='QQQ' then 'hedge'
    when kind='share' then 'shares' else kind||case when q>0 then 's_bought' else 's_sold' end end leg, sum(q) q, sum(v) v, max(m) m
  from (select p.book_id, upper(trim(coalesce(nullif(p.underlying,''),p.symbol))) t, case p.put_call when 'C' then 'call' when 'P' then 'put' else 'share' end kind,
      case when p.put_call in ('C','P') then p.strike end k, case when p.put_call in ('C','P') then p.expiry end e, p.position q, p.position_value v, p.mark_price m
    from public.account_positions_daily p join base on base.book_id=p.book_id and base.d=p.report_date where p.position<>0) z group by 1,2,3,4,5,6),
tr as (select t.book_id, t.ticker t, t.kind, t.strike k, t.expiry e, t.leg, sum(case t.side when 'bought' then t.qty else -t.qty end) q, sum(t.cash) c
  from public.trades t join base on base.book_id=t.book_id and t.day>base.d where t.source<>'seed' group by 1,2,3,4,5,6),
j as (select coalesce(pr.book_id,tr.book_id) book_id, coalesce(pr.t,tr.t) t, coalesce(pr.kind,tr.kind) kind, coalesce(pr.k,tr.k) k, coalesce(pr.e,tr.e) e, coalesce(pr.leg,tr.leg) leg,
    coalesce(pr.q,0) was, coalesce(pr.v,0) v0, pr.m m0, coalesce(tr.q,0) dq, coalesce(tr.c,0) c
  from pr full join tr on pr.book_id=tr.book_id and pr.t=tr.t and pr.kind=tr.kind and pr.leg=tr.leg and pr.k is not distinct from tr.k and pr.e is not distinct from tr.e)
select j.book_id, j.t ticker, j.leg, j.kind, j.k strike, j.e expiry, j.was+j.dq qty, case j.kind when 'share' then 1 else 100 end multiplier,
  coalesce(case j.kind when 'share' then q.spot else px.m end, j.m0) price, case j.kind when 'share' then q.captured_at else px.at end priced_at,
  (j.was+j.dq)*case j.kind when 'share' then 1 else 100 end*coalesce(case j.kind when 'share' then q.spot else px.m end, j.m0) value,
  j.v0 value_before, j.c cash,
  case when j.was+j.dq=0 then 0 else (j.was+j.dq)*case j.kind when 'share' then 1 else 100 end*coalesce(case j.kind when 'share' then q.spot else px.m end, j.m0) end - j.v0 + j.c made,
  case j.kind when 'share' then 1 else px.delta end*(j.was+j.dq)*case j.kind when 'share' then 1 else 100 end delta_shares, px.iv, base.d since
from j join base on base.book_id=j.book_id left join px on px.t=j.t and px.kind=j.kind and px.k=j.k and px.e=j.e left join public.ticker_quotes_live q on j.kind='share' and upper(q.ticker)=j.t;
comment on view public.holdings_now is 'Every holding now, one row per account, company, part and contract. made = since the last IBKR close (column since).';
revoke all on public.holdings_now from anon;

create function public.take_account_tick() returns integer language plpgsql security definer set search_path = '' as $f$
declare ny timestamp := now() at time zone 'America/New_York'; closes time; last_open date; n integer; begin
  if extract(isodow from ny)>5 or exists (select 1 from public.market_calendar where date=ny::date and kind='closed') then return 0; end if;
  select c.closes into closes from public.market_calendar c where c.date=ny::date and c.kind='early_close';
  if ny::time < '09:30' or ny::time > coalesce(closes,'16:00') + interval '6 minutes' then return 0; end if;
  select max(d)::date into last_open from generate_series(ny::date-7, ny::date-1, interval '1 day') d
    where extract(isodow from d)<6 and not exists (select 1 from public.market_calendar m where m.date=d::date and m.kind='closed');
  with h as (select * from public.holdings_now where since>=last_open and since<ny::date),
  g as (select book_id, ticker, leg, sum(made) made from h group by 1,2,3),
  s as (select book_id, sum(made) made, sum(made) filter (where leg='shares') a, sum(made) filter (where leg='calls_bought') b, sum(made) filter (where leg='calls_sold') c,
    sum(made) filter (where leg='puts_bought') d, sum(made) filter (where leg='puts_sold') e, sum(made) filter (where leg='hedge') f from g group by 1),
  co as (select book_id, jsonb_object_agg(ticker, legs) j from (select book_id, ticker, jsonb_object_agg(leg, round(made)) legs from g group by 1,2) z group by 1)
  insert into public.account_ticks (book_id, at, value, made, shares, calls_bought, calls_sold, puts_bought, puts_sold, hedge, by_company)
  select s.book_id, date_trunc('minute', now()), round(v.value+s.made,2), round(s.made,2), round(coalesce(a,0),2), round(coalesce(b,0),2), round(coalesce(c,0),2), round(coalesce(d,0),2), round(coalesce(e,0),2), round(coalesce(f,0),2),
    case when extract(minute from ny)::int % 30 < 5 or ny::time >= coalesce(closes,'16:00') then co.j end
  from s join co using (book_id) join lateral (select value from public.account_days a where a.book_id=s.book_id order by day desc limit 1) v on true
  where (select max(priced_at) from h where h.book_id=s.book_id) > now() - interval '10 minutes'
  on conflict do nothing;
  get diagnostics n = row_count; return n;
end $f$;

do $$ declare f text; begin foreach f in array array['fill_leg_days(date)','fill_account_days(date)','fill_prices_daily(date)','new_version_daily(integer)','take_account_tick()'] loop
  execute format('revoke execute on function public.%s from public, anon, authenticated', f); end loop; end $$;

-- ── First fill ──────────────────────────────────────────────────────────────────────────────────────────────────────
insert into public.companies (ticker, name, kind, sector_etf, rivals) values
 ('AVGO','Broadcom','stock','SMH','{MU,NVDA}'),('NVDA','Nvidia','stock','SMH','{AMD,AVGO}'),('SNDK','SanDisk','stock','SMH','{MU,STX}'),('GOOGL','Alphabet','stock','XLC','{META,MSFT}'),
 ('ANT','Anthropic','stock','QQQ','{GOOGL,MSFT}'),('CCJ','Cameco','stock','URA','{NXE,DNN}'),('BABA','Alibaba','stock','KWEB','{JD,PDD}'),('LULU','Lululemon','stock','XRT','{NKE,GAP}'),
 ('NKE','Nike','stock','XRT','{LULU,ADDYY}'),('ADBE','Adobe','stock','IGV','{CRM,MSFT}'),('INTU','Intuit','stock','IGV','{HRB,CRM}'),('CRM','Salesforce','stock','IGV','{NOW,MSFT}'),
 ('ACN','Accenture','stock','IGV','{IBM,CTSH}'),('PYPL','PayPal','stock','IPAY','{XYZ,V}'),('FIS','FIS','stock','IPAY','{FISV,JKHY}'),('CVS','CVS','stock','XLV','{UNH,CI}'),
 ('PEP','Pepsi','stock','XLP','{KO,KDP}'),('OXY','Occidental','stock','XLE','{XOM,CVX}'),('SPCX','SpaceX','stock','ITA','{RKLB,BA}'),('UBER','Uber','stock','IYT','{LYFT,DASH}'),
 ('NFLX','Netflix','stock','XLC','{DIS,SPOT}'),('TLT','TLT','etf',null,'{IEF,SPY}'),
 ('MU','Micron','stock',null,null),('AMD','AMD','stock',null,null),('STX','Seagate','stock',null,null),('META','Meta','stock',null,null),('MSFT','Microsoft','stock',null,null),('NXE','NexGen','stock',null,null),
 ('DNN','Denison','stock',null,null),('JD','JD','stock',null,null),('PDD','PDD','stock',null,null),('GAP','Gap','stock',null,null),('ADDYY','Adidas','stock',null,null),('HRB','H&R Block','stock',null,null),
 ('NOW','ServiceNow','stock',null,null),('IBM','IBM','stock',null,null),('CTSH','Cognizant','stock',null,null),('XYZ','Block','stock',null,null),('V','Visa','stock',null,null),('FISV','Fiserv','stock',null,null),
 ('JKHY','Jack Henry','stock',null,null),('UNH','UnitedHealth','stock',null,null),('CI','Cigna','stock',null,null),('KO','Coca-Cola','stock',null,null),('KDP','Keurig Dr Pepper','stock',null,null),
 ('XOM','Exxon','stock',null,null),('CVX','Chevron','stock',null,null),('RKLB','Rocket Lab','stock',null,null),('BA','Boeing','stock',null,null),('LYFT','Lyft','stock',null,null),('DASH','DoorDash','stock',null,null),
 ('DIS','Disney','stock',null,null),('SPOT','Spotify','stock',null,null),('IEF','7 to 10 year Treasuries','etf',null,null),('SPY','S&P 500','etf',null,null),('QQQ','Nasdaq 100','etf',null,null),('IWM','Small companies','etf',null,null),
 ('SMH','Chips','etf',null,null),('URA','Uranium','etf',null,null),('KWEB','China internet','etf',null,null),('XRT','Retail','etf',null,null),('IGV','Software','etf',null,null),('IPAY','Payments','etf',null,null),
 ('ITA','Defense','etf',null,null),('IYT','Transport','etf',null,null),
 ('AIG','AIG','stock',null,null),('AMZN','Amazon','stock',null,null),('CEG','Constellation','stock',null,null),('COST','Costco','stock',null,null),('F','Ford','stock',null,null),('JPM','JPMorgan','stock',null,null),
 ('KR','Kroger','stock',null,null),('LCID','Lucid','stock',null,null),('LEN','Lennar','stock',null,null),('MRNA','Moderna','stock',null,null),('PFE','Pfizer','stock',null,null),('T','AT&T','stock',null,null);
insert into public.companies (ticker, name, kind, sector) select symbol, name, case when etf then 'etf' else 'stock' end, sector from public.market_sectors where name is not null
  on conflict (ticker) do update set sector=excluded.sector;
update public.companies c set industry=s.sector from public.sundial_names s where s.ticker=c.ticker and c.kind='stock';
insert into public.outside_series (id, name, source, source_id) select id, title, 'FRED', series from public.econ_cards;
insert into public.hedge_periods (book_id, ticker, asked_delta, fell_on, started_on, planned_end, note) values ('N','QQQ',600,'2026-12-10','2026-12-21','2027-01-11','First one. Short 1,000 with 12 calls.');
select public.fill_leg_days('2026-09-01'); select public.fill_account_days('2026-09-01'); select public.fill_prices_daily('2024-01-01'); select public.new_version_daily();

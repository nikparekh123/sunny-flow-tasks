-- Steps to cover (28 December 2026): sunny-pages also reads when he changed his view of a company, from view_log, which
-- already keeps every change. Only the function that reads for the new website changes. No table is touched.
CREATE OR REPLACE FUNCTION public.pages_src()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
select jsonb_build_object(
  'now', now(),
  'home', (select jsonb_object_agg(case id when 1 then 'S' when 2 then 'N' else 'T' end, jsonb_build_object('at', built_at, 'p', jsonb_build_object('account', payload->'account', 'hours', payload->'hours'))) from home_snapshot where id in (1,2,4)),
  'holdings', (select jsonb_agg(to_jsonb(h) order by h.book_id, h.ticker, h.leg, h.expiry, h.strike) from holdings_now h),
  'trades', (select jsonb_agg(to_jsonb(t) - 'id' - 'source' order by t.at, t.id) from trades t where t.day >= '2026-08-31'),
  'legDays', (select jsonb_agg(jsonb_build_array(l.book_id, l.day, l.ticker, l.leg, l.qty, l.value, l.cash, l.fees, l.made, l.realized) order by l.day, l.book_id, l.ticker, l.leg) from leg_days l),
  'accountDays', (select jsonb_agg(to_jsonb(d) - 'updated_at' order by d.day, d.book_id) from account_days d),
  'history', (select jsonb_agg(to_jsonb(d) - 'built_at' - 'groups' order by d.day, d.book_id) from account_history d),
  'ticks', (select jsonb_agg(to_jsonb(k) - 'by_company' order by k.at) from account_ticks k where k.at > now() - interval '7 days'),
  'closes', (select jsonb_object_agg(x.ticker, x.c) from (select ticker, jsonb_agg(jsonb_build_array(day, round(close, 4)) order by day) c from prices_daily where day >= (current_date - 400) and close is not null group by ticker) x),
  'companies', (select jsonb_object_agg(c.ticker, jsonb_build_object('name', c.name, 'kind', c.kind, 'industry', c.industry, 'sector', c.sector, 'etf', c.sector_etf, 'rivals', c.rivals, 'options', c.has_options)) from companies c where not c.in_planner or c.ticker in (select ticker from holdings_now)),
  'market', (select jsonb_object_agg(m.symbol, to_jsonb(m) - 'symbol') from market_live m),
  'sectors', (select jsonb_agg(to_jsonb(m) - 'week_base_date' - 'week_start' - 'sp_weight_at') from market_sectors m),
  'econ', (select jsonb_agg(jsonb_build_object('id', e.id, 'ord', e.ord, 'title', e.title, 'rhythm', e.rhythm, 'watch', e.watch, 'last', e.last_period, 'landed', e.landed_at, 'card', e.card) order by e.ord) from econ_cards e),
  'macro', (select jsonb_agg(jsonb_build_object('d', m.event_date, 't', m.event_time, 'name', m.name, 'cat', m.category, 'imp', m.importance, 'fc', m.forecast, 'pv', m.previous, 'ac', m.actual, 'hol', m.is_holiday, 'early', m.early_close) order by m.event_date, m.event_time) from macro_events m where m.event_date between current_date - 45 and current_date + 60),
  'earnings', (select jsonb_agg(jsonb_build_object('t', e.ticker, 'd', e.report_date, 'when', e.report_time, 'q', e.fiscal_period, 'est', e.date_estimated) order by e.report_date) from earnings_events e where e.report_date between current_date - 420 and current_date + 100 and e.ticker in (select ticker from holdings_now union select unnest(rivals) from companies where ticker in (select ticker from holdings_now))),
  'targets', (select jsonb_object_agg(f.ticker, to_jsonb(f) - 'ticker') from (select distinct on (ticker) ticker, day, analyst_target as mean, analyst_low as low, analyst_high as high, n_buy as buy, n_hold as hold, n_sell as sell from ticker_fundamentals order by ticker, day desc) f),
  'names', (select jsonb_object_agg(n.ticker, to_jsonb(n) - 'ticker' - 'lean_by') from sundial_names n),
  'views', (select jsonb_object_agg(v.ticker, to_jsonb(v) - 'ticker' - 'updated_by' - 'buy_price') from views v),
  'viewLog', (select jsonb_agg(jsonb_build_object('t', l.ticker, 'at', l.at, 'was', l.was->>'view', 'now', l.now->>'view') order by l.at, l.id) from view_log l where l.at >= '2026-12-28' and l.was->>'view' is distinct from l.now->>'view'),
  'worth', (select jsonb_object_agg(w.ticker, to_jsonb(w) - 'ticker') from company_values w),
  'deltaDays', (select jsonb_agg(jsonb_build_array(z.book_id, z.day, z.shares, round(z.options)) order by z.day, z.book_id) from delta_days z where z.missing = 0 and z.shares > 0),
  'viewRanges', (select jsonb_agg(to_jsonb(v) - 'updated_at' order by v.ord) from view_ranges v),
  'notes', (select jsonb_agg(to_jsonb(n) - 'created_by' order by n.created_at desc) from notes n where n.removed_at is null),
  'goals', (select jsonb_agg(to_jsonb(g)) from goals g),
  'hedge', (select jsonb_agg(to_jsonb(p) - 'created_at' - 'updated_at' order by p.started_on) from hedge_periods p),
  'hedgeChecks', (select jsonb_agg(to_jsonb(c)) from (select distinct on (book_id) * from hedge_checks order by book_id, at desc) c),
  'tech', (select jsonb_object_agg(s.ticker, to_jsonb(s) - 'ticker' - 'reads' - 'zones') from (select distinct on (ticker) * from ticker_technicals order by ticker, day desc) s),
  'walls', (select jsonb_agg(to_jsonb(g)) from (select distinct on (ticker, expiry) ticker, expiry, day, spot, call_wall, call_wall2, put_wall, put_wall2, flip from gex_walls where run_at > now() - interval '5 days' and expiry >= current_date order by ticker, expiry, run_at desc) g),
  'sync', (select jsonb_agg(to_jsonb(r)) from (select distinct on (book_id) book_id, started_at, finished_at, status from ibkr_sync_runs where status = 'success' order by book_id, started_at desc) r),
  'dividends', (select jsonb_agg(jsonb_build_object('t', d.ticker, 'ex', d.ex_date, 'pay', d.pay_date, 'amt', d.cash_amount, 'freq', d.frequency) order by d.ex_date) from dividends d where d.ex_date >= current_date - 400),
  'reports', (select jsonb_agg(to_jsonb(r) || jsonb_build_object('facts', (select jsonb_agg(to_jsonb(f) - 'report_id') from report_facts f where f.report_id = r.id))) from company_reports r where r.status = 'read'),
  'research', (select jsonb_agg(jsonb_build_object('t', n.ticker, 'asof', n.asof, 'src', n.source, 'topic', n.topic, 'metric', n.metric, 'label', n.label, 'period', n.period, 'v', n.value, 'txt', n.value_text, 'unit', n.unit)) from research_numbers n),
  'kept', (select jsonb_object_agg(k.id, jsonb_build_object('at', k.at, 'd', k.data)) from pages_kept k)
)
;
$function$;

-- New version, step 4 (27 Dec 2026): 13 columns that have never held a value and that no code names.
-- Stops without changing anything if a single value turns up.
do $$ declare c text; n bigint; begin
  foreach c in array array['eps_actual','eps_forecast','eps_surprise_pct','eps_revisions_up','eps_revisions_down','revenue_actual','revenue_forecast','revenue_surprise_pct','last_price','last_change_pct','extended_price','extended_change_pct'] loop
    execute format('select count(%I) from public.earnings_events', c) into n;
    if n > 0 then raise exception 'earnings_events.% holds % values', c, n; end if;
    execute format('alter table public.earnings_events drop column %I', c);
  end loop;
  select count(rolled_from) into n from public.option_trades;
  if n > 0 then raise exception 'option_trades.rolled_from holds % values', n; end if;
  alter table public.option_trades drop column rolled_from;
end $$;

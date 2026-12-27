-- New version, step 3 (27 Dec 2026): put away what nothing reads, drop doubled indexes, keep the new tables fed.
-- Nothing is deleted. Bring a table back with: alter table archive.<name> set schema public;
do $$ declare t text; begin
  foreach t in array array['analyst_actions','analyst_consensus','analyst_insights','guidance_events','name_news','income_scanner_universe','income_sleeve_names','payoff_plans','strategy_overlay','team_members'] loop
    execute format('alter table public.%I set schema archive', t);
    insert into archive.retired_objects (name, kind, archived_at, drop_after) values (t, 'table', now(), date '2027-01-31');
  end loop; end $$;
-- Doubled (another index already starts with the same columns):
drop index public.daily_closes_ticker_idx;            -- (ticker)              covered by daily_closes_pkey
drop index public.idx_earnings_events_ticker;         -- (ticker)              covered by earnings_events_ticker_report_date_key
drop index public.idx_ticker_iv_daily_ticker_date;    -- (ticker, date)        covered by ticker_iv_daily_pkey
drop index public.idx_macro_events_date;              -- (event_date)          covered by idx_macro_events_date_time
drop index public.dividends_upcoming_idx;             -- (ticker, ex_date)     covered by dividends_pkey
drop index public.research_numbers_ticker;            -- (ticker, asof)        covered by its unique key
drop index public.positions_book_id_idx;              -- (book_id)             covered by positions_book_ticker_key
drop index public.reports_book_id_idx;                -- (book_id)             covered by reports_book_kind_period_key
drop index public.account_history_book_id_idx;        -- (book_id)             covered by account_history_pkey
drop index public.idx_members_email_lower;            -- lower(email)          same as members_email_lower_idx
-- Never used once since the database began counting:
drop index public.option_trades_recently_synced_idx;  -- (last_synced_at desc) where last_synced_at is not null and voided_at is null
drop index public.idx_earnings_events_scope_date;     -- (scope_tag, report_date)
drop index public.share_sells_source_idx;             -- (source)
-- The new tables' own upkeep. Times are UTC. IBKR's daily report lands 10:30 and 13:30.
select cron.schedule('new-version-daily', '55 10,13 * * *', 'select public.new_version_daily();');
select cron.schedule('new-version-prices', '15 22 * * 1-5', 'select public.fill_prices_daily(current_date - 7);');
select cron.schedule('account-ticks-5min', '*/5 13-21 * * 1-5', 'select public.take_account_tick();');
analyze public.leg_days; analyze public.account_days; analyze public.prices_daily; analyze public.companies;

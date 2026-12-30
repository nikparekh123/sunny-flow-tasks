-- Messages, step 1: the rules run silently (Nik, 30 December 2026: "yes to both"). Four columns on the empty table `notices` and one clock.
-- Nothing is sent. Every row the silent run writes has a reason in `why`; 'silent' means it would have come.
alter table public.notices
  add column if not exists why text,             -- why it was held back
  add column if not exists nums jsonb,           -- price, strike and percent at that moment
  add column if not exists device text,          -- phone, mac or web
  add column if not exists gone_at timestamptz;  -- taken back: opened, or no longer true

-- every minute on market days, 8:00 AM to 5:00 PM New York in winter and in summer. The function itself does nothing outside the session,
-- but for the two quiet lines at 8:00 AM and five minutes after the close
select cron.schedule('sunny-notify', '* 12-21 * * 1-5', $$select public.cron_invoke_function_body('sunny-notify', '{}'::jsonb, 20000)$$);

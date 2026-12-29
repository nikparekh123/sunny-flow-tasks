-- When the story finder runs (function sunny-stories). Adds four clocks, changes nothing that exists.
-- market: after the close and again early in the morning · now: every 15 minutes in the session · week: Sunday, new groups and the calendar
select cron.schedule('sunny-stories-close',   '35 21 * * 1-5',      $$select public.cron_invoke_function_body('sunny-stories', '{"job":"market"}'::jsonb, 60000)$$);
select cron.schedule('sunny-stories-morning', '35 11 * * 1-6',      $$select public.cron_invoke_function_body('sunny-stories', '{"job":"market"}'::jsonb, 60000)$$);
select cron.schedule('sunny-stories-now',     '7,22,37,52 13-21 * * 1-5', $$select public.cron_invoke_function_body('sunny-stories', '{"job":"now"}'::jsonb, 60000)$$);
select cron.schedule('sunny-stories-week',    '20 14 * * 0',        $$select public.cron_invoke_function_body('sunny-stories', '{"job":"week"}'::jsonb, 60000)$$);

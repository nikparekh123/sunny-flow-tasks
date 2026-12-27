-- The new Sunny's pages are kept fresh by the function sunny-pages (it reads, and writes only to pages and pages_kept).
-- Times are UTC. Adds five jobs, changes none. The hours never overlap, so two builds never run at once.
--   every minute from an hour before the open to an hour after the close (13:00 to 21:59, Monday to Friday)
select cron.schedule('sunny-pages-market', '* 13-21 * * 1-5', $$select public.cron_invoke_function_body('sunny-pages', '{"job":"build"}'::jsonb, 60000)$$);
--   every five minutes before and after that, while futures and pre-market prices move
select cron.schedule('sunny-pages-around', '*/5 8-12,22-23 * * 1-5', $$select public.cron_invoke_function_body('sunny-pages', '{"job":"build"}'::jsonb, 60000)$$);
--   every fifteen minutes at night and at the weekend
select cron.schedule('sunny-pages-night', '*/15 0-7 * * *', $$select public.cron_invoke_function_body('sunny-pages', '{"job":"build"}'::jsonb, 60000)$$);
select cron.schedule('sunny-pages-weekend', '*/15 8-23 * * 0,6', $$select public.cron_invoke_function_body('sunny-pages', '{"job":"build"}'::jsonb, 60000)$$);
--   the outside world (daily closes, the economy, company facts): before the open, at the open and after the close
select cron.schedule('sunny-pages-outside', '40 10,13,21 * * *', $$select public.cron_invoke_function_body('sunny-pages', '{"job":"outside"}'::jsonb, 60000)$$);

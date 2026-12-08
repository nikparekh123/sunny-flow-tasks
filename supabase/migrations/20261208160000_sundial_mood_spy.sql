-- Sundial moods and SPY in book N (8 Dec 2026). Already applied on 8 Dec 2026 through the Management API.
-- Nik: "Yes to SpaceX lines, build it, SPY in book N". The moods are in supabase/functions/_shared/mood.ts and docs/SUNDIAL.md rule 2a.
-- 1. Controls can save Mood
alter table public.sundial_controls drop constraint sundial_controls_size_check;
alter table public.sundial_controls add constraint sundial_controls_size_check
  check (size = any (array['mood', '1/3', '1/2', '3/4', 'full', '0.75sd']));
-- 2. SPY in book N: +10% line, no puts, put cap 30, next 3 expiries (size empty = Mood)
insert into public.sundial_controls (ticker, book_id, up, puts, put_cap, expiries)
values ('SPY', 'N', 0.10, 0, 30, 3)
on conflict (ticker) do nothing;
-- 3. The 2027 CPI and jobs report dates (BLS schedule, 8:30 AM New York)
insert into public.macro_events (event_date, event_time, country, name, category, importance, source, source_id) values
  ('2027-01-13', '08:30', 'US', 'CPI (December 2026)', 'inflation', 3, 'manual', 'bls:cpi:2027-01-13'),
  ('2027-02-11', '08:30', 'US', 'CPI (January 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-02-11'),
  ('2027-03-10', '08:30', 'US', 'CPI (February 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-03-10'),
  ('2027-04-13', '08:30', 'US', 'CPI (March 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-04-13'),
  ('2027-05-12', '08:30', 'US', 'CPI (April 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-05-12'),
  ('2027-06-10', '08:30', 'US', 'CPI (May 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-06-10'),
  ('2027-07-14', '08:30', 'US', 'CPI (June 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-07-14'),
  ('2027-08-11', '08:30', 'US', 'CPI (July 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-08-11'),
  ('2027-09-14', '08:30', 'US', 'CPI (August 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-09-14'),
  ('2027-10-14', '08:30', 'US', 'CPI (September 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-10-14'),
  ('2027-11-10', '08:30', 'US', 'CPI (October 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-11-10'),
  ('2027-12-10', '08:30', 'US', 'CPI (November 2027)', 'inflation', 3, 'manual', 'bls:cpi:2027-12-10'),
  ('2027-01-08', '08:30', 'US', 'Jobs report (December 2026)', 'jobs', 3, 'manual', 'bls:empsit:2027-01-08'),
  ('2027-02-05', '08:30', 'US', 'Jobs report (January 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-02-05'),
  ('2027-03-05', '08:30', 'US', 'Jobs report (February 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-03-05'),
  ('2027-04-02', '08:30', 'US', 'Jobs report (March 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-04-02'),
  ('2027-05-07', '08:30', 'US', 'Jobs report (April 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-05-07'),
  ('2027-06-04', '08:30', 'US', 'Jobs report (May 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-06-04'),
  ('2027-07-02', '08:30', 'US', 'Jobs report (June 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-07-02'),
  ('2027-08-06', '08:30', 'US', 'Jobs report (July 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-08-06'),
  ('2027-09-03', '08:30', 'US', 'Jobs report (August 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-09-03'),
  ('2027-10-08', '08:30', 'US', 'Jobs report (September 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-10-08'),
  ('2027-11-05', '08:30', 'US', 'Jobs report (October 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-11-05'),
  ('2027-12-03', '08:30', 'US', 'Jobs report (November 2027)', 'jobs', 3, 'manual', 'bls:empsit:2027-12-03')
on conflict (event_date, name, country) do nothing;

-- Sundial collar page (handoff 2026-12-16): reference data per name, and a cache for the slow half of the page.
-- Fair value: my DCF from the 15 Dec value screen (Nik, 16 Dec 2026: "use your DCF and drop the discount rate row").
-- Sector: fine, in plain words (Nik, 16 Dec: "fine sectors"). EPS: last 12 months, diluted, from SEC filings, in USD per
-- traded share (Alibaba per ADS = 8 shares; Cameco's Canadian dollars at 0.72; SanDisk on the 8-for-1 count of 20 Nov 2026,
-- its filings to 2 Oct are on the old count). Only the sundial function reads these.
create table if not exists public.sundial_names (
  ticker text primary key,
  name text not null,
  sector text,
  fair numeric,
  no_fair text,
  eps_ttm numeric,
  eps_to date,
  no_pe text,
  updated_at timestamptz not null default now()
);
alter table public.sundial_names enable row level security;
create table if not exists public.sundial_collar_cache (
  key text primary key,
  at timestamptz not null,
  body jsonb not null
);
alter table public.sundial_collar_cache enable row level security;
insert into public.sundial_names (ticker, name, sector, fair, no_fair, eps_ttm, eps_to, no_pe) values
  ('BABA', 'Alibaba', 'China internet', '129.64', null, '6.4', '2026-03-31', null),
  ('NVDA', 'Nvidia', 'Semiconductors', '144.1', null, '9.31', '2026-10-25', null),
  ('LULU', 'Lululemon', 'Apparel', '129.65', null, '11.31', '2026-11-01', null),
  ('SPCX', 'SpaceX', 'Space', null, 'No cash profit yet', null, null, 'No profit yet'),
  ('TLT', 'TLT', 'Treasury bonds', null, 'Bond fund', null, null, 'Bond fund'),
  ('ADBE', 'Adobe', 'Software', '307', null, '17.91', '2026-08-28', null),
  ('INTU', 'Intuit', 'Software', '387', null, '17.46', '2026-10-31', null),
  ('CVS', 'CVS', 'Health care', '132', null, '8.61', '2026-09-30', null),
  ('ACN', 'Accenture', 'IT services', '231.37', null, '13.56', '2026-08-31', null),
  ('PYPL', 'PayPal', 'Payments', '91', null, '5.24', '2026-09-30', null),
  ('OXY', 'Occidental', 'Energy', '65.72', null, '7.42', '2026-09-30', null),
  ('AVGO', 'Broadcom', 'Semiconductors', '156.34', null, '7.84', '2026-08-02', null),
  ('NKE', 'Nike', 'Apparel', '11.28', null, '2.09', '2026-08-31', null),
  ('CRM', 'Salesforce', 'Software', '236.63', null, '11.22', '2026-10-31', null),
  ('GOOGL', 'Alphabet', 'Internet', '259', null, '19.15', '2026-09-30', null),
  ('PEP', 'Pepsi', 'Consumer staples', '87.76', null, '7.95', '2026-09-05', null),
  ('ANT', 'Anthropic', 'AI', null, 'Listed 19 Nov', null, null, 'Too new for a year of results'),
  ('FIS', 'FIS', 'Payments', '48', null, '6.68', '2026-09-30', null),
  ('SNDK', 'SanDisk', 'Semiconductors', '343', null, '15.7013', '2026-10-02', null),
  ('CCJ', 'Cameco', 'Uranium', null, 'Not covered yet', '0.972', '2025-12-31', null),
  ('UBER', 'Uber', 'Mobility', '75', null, '1.7', '2026-09-30', null),
  ('NFLX', 'Netflix', 'Media', '38', null, '3.46', '2026-09-30', null),
  ('SPY', 'SPY', 'Index fund', null, 'Index fund', null, null, 'Index fund')
on conflict (ticker) do update set name = excluded.name, sector = excluded.sector, fair = excluded.fair, no_fair = excluded.no_fair,
  eps_ttm = excluded.eps_ttm, eps_to = excluded.eps_to, no_pe = excluded.no_pe, updated_at = now();

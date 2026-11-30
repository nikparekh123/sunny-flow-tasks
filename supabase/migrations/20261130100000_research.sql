-- Research (handoff 2026-11-29-research): long-term ideas, SpaceX first. The sunny-research function builds one
-- document per idea every 15 minutes (weekdays 6 AM to 10 PM New York) from SpaceX's investor feeds, SEC filings, the
-- shareholder question portal, the launch record and the quarterly figures in its own code, and keeps it here.
-- The clients read it through the function (it lays the live price over it); they never read these tables directly,
-- except Links and notes, which the owners of a book write themselves.

-- One document per idea, as the page shows it (every number already a display string).
create table if not exists public.research_docs (
  idea text primary key,
  doc jsonb not null,
  built_at timestamptz not null default now(),
  build text
);
alter table public.research_docs enable row level security;
revoke all on public.research_docs from anon, authenticated;

-- What changed: one row per item from a feed (a press release, an event, an SEC filing), kept so This week has a history
-- and an item is never shown as new twice.
create table if not exists public.research_feed (
  id bigserial primary key,
  idea text not null,
  src text not null,                  -- 'pr', 'event', 'sec'
  key text not null,                  -- the feed's own id (release id, event id, SEC accession number)
  at timestamptz not null,            -- when it happened (the release's time, the filing date)
  line text not null,                 -- the plain line on the page
  tone text not null default 'neutral',  -- helps | hurts | neutral
  tag text not null default 'Fact',   -- Fact | Claim | Forecast | Opinion | Promise
  big boolean not null default false,
  source text not null,               -- 'SpaceX press release', 'SpaceX events', 'SEC 8-K' ...
  url text,
  was text,                           -- 'Was Claim · confirmed Nov 9'
  seen_at timestamptz not null default now(),
  unique (idea, src, key)
);
alter table public.research_feed enable row level security;
revoke all on public.research_feed from anon, authenticated;

-- Each breaker's state, so a push goes out once when it changes and never again while it holds.
create table if not exists public.research_breakers (
  idea text not null,
  k text not null,
  state text not null,                -- clear | watch | trip
  since timestamptz not null default now(),
  checked_at timestamptz not null default now(),
  line text,
  primary key (idea, k)
);
alter table public.research_breakers enable row level security;
revoke all on public.research_breakers from anon, authenticated;

-- Links and notes: written by the owners of a book (Nik and Nicolay), read by every member.
create table if not exists public.research_page_notes (
  id bigserial primary key,
  idea text not null,
  user_id uuid not null default auth.uid(),
  author text not null,               -- 'Nik', 'Nicolay', 'Claude'
  section text,                       -- 'SI', 'Money' ... or null
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create table if not exists public.research_page_links (
  id bigserial primary key,
  idea text not null,
  user_id uuid not null default auth.uid(),
  url text not null check (url ~ '^https?://' and length(url) < 2000),
  site text,
  title text,
  status text not null default 'saved',   -- saved (reading comes later)
  created_at timestamptz not null default now()
);
alter table public.research_page_notes enable row level security;
alter table public.research_page_links enable row level security;
drop policy if exists research_page_notes_read on public.research_page_notes;
create policy research_page_notes_read on public.research_page_notes for select to authenticated
  using (exists (select 1 from public.book_members m where m.user_id = auth.uid()));
drop policy if exists research_page_notes_write on public.research_page_notes;
create policy research_page_notes_write on public.research_page_notes for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.my_owned_books()));
drop policy if exists research_page_notes_delete on public.research_page_notes;
create policy research_page_notes_delete on public.research_page_notes for delete to authenticated using (user_id = auth.uid());
drop policy if exists research_page_links_read on public.research_page_links;
create policy research_page_links_read on public.research_page_links for select to authenticated
  using (exists (select 1 from public.book_members m where m.user_id = auth.uid()));
drop policy if exists research_page_links_write on public.research_page_links;
create policy research_page_links_write on public.research_page_links for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.my_owned_books()));
drop policy if exists research_page_links_delete on public.research_page_links;
create policy research_page_links_delete on public.research_page_links for delete to authenticated using (user_id = auth.uid());
revoke update on public.research_page_notes, public.research_page_links from anon, authenticated;

-- Every 15 minutes; the function itself builds only on weekdays from 6 AM to 10 PM New York (so it stays right across
-- daylight saving) unless the call is forced.
select cron.unschedule('sunny-research') where exists (select 1 from cron.job where jobname = 'sunny-research');
select cron.schedule('sunny-research', '*/15 * * * *',
  $$select public.cron_invoke_function_body('sunny-research', '{"mode":"build"}'::jsonb, 120000)$$);

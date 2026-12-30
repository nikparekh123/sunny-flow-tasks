-- Right now, the days before (Nik, 30 December 2026). One row for each account view and market day: what the page of that day needs.
-- Saved after the close, set to IBKR's own numbers the next morning, and locked from then on.
create table public.saved_days (
  book_id  text        not null check (book_id in ('S', 'N', 'T')),   -- Sunny, Nicolay, both together
  day      date        not null,
  data     jsonb       not null,                                      -- the line, the sentence, the value before and after, every company, the hedge, the moments, QQQ
  final    boolean     not null default false,                        -- true once IBKR's report is in
  saved_at timestamptz not null default now(),
  primary key (book_id, day)
);

-- who may read: the same rule as the pages table, so Nicolay's login sees only its own account
alter table public.saved_days enable row level security;
create policy "own accounts read" on public.saved_days for select to authenticated using (book_id in (select my_books()));
revoke all on public.saved_days from anon, authenticated, service_role;
grant select on public.saved_days to authenticated;
grant select, insert, update on public.saved_days to service_role;

-- a locked day cannot be changed, and no day can be deleted, not even by the server
create function public.saved_days_keep() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'a saved day is never deleted'; end if;
  if old.final then raise exception 'this day is locked'; end if;
  return new;
end $$;
create trigger saved_days_keep before update or delete on public.saved_days for each row execute function public.saved_days_keep();

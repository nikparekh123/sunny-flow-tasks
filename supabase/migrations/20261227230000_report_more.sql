-- The rest of what a company's report holds, as numbers, for the parts of the company page still to be designed:
-- five years and five quarters of its statements, what the price was against sales, profit and cash, earnings expected
-- for the next three years, each analyst's rating, its place among all companies, its two rivals, and the trend marks.
-- Its own table, so the minute by minute page build does not carry it.
create table if not exists public.report_more (
  report_id bigint primary key references public.company_reports(id) on delete cascade,
  data jsonb not null
);
alter table public.report_more enable row level security;
drop policy if exists "members read" on public.report_more;
create policy "members read" on public.report_more for select to authenticated
  using (exists (select 1 from public.book_members m where m.user_id = (select auth.uid())));
revoke all on public.report_more from anon;
revoke insert, update, delete, truncate, references, trigger on public.report_more from authenticated;
grant select on public.report_more to authenticated;
grant all on public.report_more to service_role;

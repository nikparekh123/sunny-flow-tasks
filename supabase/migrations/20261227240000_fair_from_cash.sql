-- For steady companies the fair value is the range worked out from the cash they make (Nik's yes, 27 Dec 2026). Their report's
-- one number stays on file in report_facts and is shown beside it. Any number he types himself still wins (fair_from 'nik').
alter table public.views drop constraint if exists views_fair_from_check;
alter table public.views add constraint views_fair_from_check check (fair_from = any (array['nik','report','cash']));

-- an earlier version of the page stamped a report's number as typed by him when he only picked a view: put the source back
update public.views v set fair_from = 'report'
where v.fair_from = 'nik' and exists (select 1 from public.view_log g where g.ticker = v.ticker and g.now->>'fair_from' = 'report'
  and (g.now->>'fair_low')::numeric = v.fair_low and (g.now->>'fair_high')::numeric = v.fair_high);

update public.views v set fair_low = w.low, fair_high = w.high, fair_from = 'cash'
from public.company_values w
where w.ticker = v.ticker and w.low is not null and v.fair_from = 'report'
  and v.ticker in ('ADBE','COST','CVS','FIS','INTU','JPM','LULU','NFLX','PEP','PFE','PYPL','T','UBER');

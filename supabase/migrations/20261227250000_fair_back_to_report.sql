-- The range worked out from cash is not the fair value (Nik, 27 Dec 2026): the 13 companies that used it go back to their
-- latest report's number. A number he typed himself (fair_from 'nik') is not touched.
update public.views v set fair_low = round(x.value, 2), fair_high = round(x.value, 2), fair_from = 'report'
from (select distinct on (r.ticker) r.ticker, f.value from public.company_reports r
      join public.report_facts f on f.report_id = r.id and f.part = 'report' and f.item = 'fair_value' and f.value is not null
      order by r.ticker, r.report_date desc) x
where x.ticker = v.ticker and v.fair_from = 'cash';

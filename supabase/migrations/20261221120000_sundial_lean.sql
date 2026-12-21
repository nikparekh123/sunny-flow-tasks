-- A lean per name (Nik, 21 Dec 2026): how bullish he wants to be on it, set from what he reads about it. It sets the top
-- of the name's delta range on Sundial (sundial/collar.ts RANGE): the most delta at which a normal down week costs
-- less 0.5%, normal 1%, more 2% of the position. Only Nik's logins change it, through the sundial function (mode
-- 'lean_save', service role); changes are logged in sundial_control_log as control 'Lean'.
alter table public.sundial_names
  add column if not exists lean text not null default 'normal' check (lean in ('less', 'normal', 'more')),
  add column if not exists lean_at timestamptz,
  add column if not exists lean_by uuid;

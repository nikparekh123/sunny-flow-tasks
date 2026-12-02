-- Sundial, 2 Dec 2026 (Nik): push the moment the +20% test fits 2+ new calls (state per name and day in sundial_runs,
-- kind 'room'), and the Floor card's loss limit (a fifth Control, dollars; null = not set).
alter table public.sundial_runs drop constraint if exists sundial_runs_kind_check;
alter table public.sundial_runs add constraint sundial_runs_kind_check check (kind = any (array['plan', 'drop', 'buy', 'room']));
alter table public.sundial_controls add column if not exists loss_limit integer check (loss_limit >= 0);

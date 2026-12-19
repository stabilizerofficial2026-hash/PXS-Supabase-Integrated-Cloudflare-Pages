-- Covers the reviewed_by foreign key on community_reports.
-- Partial index keeps the index compact while supporting lookups for reviewed reports.
create index if not exists community_reports_reviewed_by_idx
  on public.community_reports (reviewed_by)
  where reviewed_by is not null;

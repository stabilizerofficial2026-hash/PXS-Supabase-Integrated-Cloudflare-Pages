-- PXS Academy member progress (Project A: Supabase Auth / member identity)
create table public.academy_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  completed_lessons smallint[] not null default '{}'::smallint[]
    check (
      cardinality(completed_lessons) <= 5
      and completed_lessons <@ array[1,2,3,4,5]::smallint[]
    ),
  best_quiz_score smallint not null default 0
    check (best_quiz_score between 0 and 5),
  quiz_attempts integer not null default 0
    check (quiz_attempts >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index academy_progress_updated_at_idx
  on public.academy_progress (updated_at desc);
alter table public.academy_progress enable row level security;
revoke all on table public.academy_progress from anon, authenticated;
grant select, insert, update on table public.academy_progress to authenticated;
create policy academy_progress_select_own
  on public.academy_progress for select to authenticated
  using ((select auth.uid()) = user_id);
create policy academy_progress_insert_own
  on public.academy_progress for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy academy_progress_update_own
  on public.academy_progress for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
comment on table public.academy_progress is
  'PXS Academy learning progress. Members can read and update only their own row; no reward or token value is attached.';

-- Activate the 90-day PXS Community Points program.
-- Points are internal participation points only: they are not PXS_CREDIT,
-- ERC-20 PXS tokens, transferable value, or a token distribution.
-- Preserve an already-started program window when this migration is replayed.
update public.demo_program_config
set enabled = true,
    starts_at = coalesce(starts_at, clock_timestamp()),
    ends_at = coalesce(ends_at, clock_timestamp() + interval '90 days'),
    updated_at = clock_timestamp()
where id = 1
  and (enabled = false or starts_at is null or ends_at is null);

-- Ensure the published starter tasks are available to signed-in members.
update public.earning_tasks
set is_active = true,
    updated_at = clock_timestamp()
where task_code in ('pxs_basics_quiz', 'community_feedback')
  and is_active = false;

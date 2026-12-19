-- Make browser proof-of-work session start idempotent and recoverable.
-- A repeated start request resumes the newest active session instead of returning HTTP 400.
create or replace function public.pxs_start_pow_participation(
  p_user_id uuid,
  p_challenge text,
  p_difficulty_bits smallint default 16
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_id uuid;
  v_max_session_seconds integer;
  v_now timestamptz := now();
begin
  if p_user_id is null then
    raise exception 'Authentication required' using errcode='28000';
  end if;
  if p_challenge is null or p_challenge !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid proof-of-work challenge' using errcode='22023';
  end if;
  if p_difficulty_bits <> 16 then
    raise exception 'Unsupported proof-of-work difficulty' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  select max_session_seconds into v_max_session_seconds
  from public.reward_policies where id=1;
  if v_max_session_seconds is null or v_max_session_seconds < 300 then
    raise exception 'Participation session policy is unavailable' using errcode='55000';
  end if;

  -- Expire sessions that have exceeded the configured maximum duration.
  update public.participation_sessions
  set status='cancelled',
      ended_at=started_at + make_interval(secs => v_max_session_seconds),
      elapsed_seconds=v_max_session_seconds
  where user_id=p_user_id and status='active'
    and started_at <= v_now - make_interval(secs => v_max_session_seconds);

  -- Resume the newest valid active session. This makes retries, duplicate
  -- requests, tab reloads and multiple browser tabs safe and idempotent.
  select id into v_id
  from public.participation_sessions
  where user_id=p_user_id and status='active'
  order by started_at desc, id desc
  limit 1
  for update;

  if v_id is not null then
    -- Repair any duplicate active rows left by older application versions.
    update public.participation_sessions
    set status='cancelled',
        ended_at=v_now,
        elapsed_seconds=least(
          v_max_session_seconds,
          greatest(0, floor(extract(epoch from (v_now-started_at)))::integer)
        )
    where user_id=p_user_id and status='active' and id <> v_id;
    return v_id;
  end if;

  insert into public.participation_sessions(
    user_id, pow_required, pow_challenge, pow_difficulty_bits
  ) values (
    p_user_id, true, p_challenge, p_difficulty_bits
  ) returning id into v_id;

  return v_id;
end;
$$;

-- Keep cancellation timestamps and elapsed time consistent for diagnostics.
create or replace function public.pxs_cancel_participation(p_user_id uuid, p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_max_session_seconds integer;
  v_updated integer;
begin
  if p_user_id is null or p_session_id is null then
    raise exception 'User and session are required' using errcode='22023';
  end if;
  select max_session_seconds into v_max_session_seconds
  from public.reward_policies where id=1;
  update public.participation_sessions
  set status='cancelled',
      ended_at=now(),
      elapsed_seconds=least(
        coalesce(v_max_session_seconds, 28800),
        greatest(0, floor(extract(epoch from (now()-started_at)))::integer)
      )
  where id=p_session_id and user_id=p_user_id and status='active';
  get diagnostics v_updated = row_count;
  return v_updated=1;
end;
$$;

revoke all on function public.pxs_start_pow_participation(uuid,text,smallint) from public, anon, authenticated;
revoke all on function public.pxs_cancel_participation(uuid,uuid) from public, anon, authenticated;
grant execute on function public.pxs_start_pow_participation(uuid,text,smallint) to service_role;
grant execute on function public.pxs_cancel_participation(uuid,uuid) to service_role;

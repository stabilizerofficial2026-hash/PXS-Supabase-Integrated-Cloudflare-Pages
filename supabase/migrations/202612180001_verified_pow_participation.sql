-- Verified browser proof-of-work participation.
-- Credits remain governed by the existing disabled reward policy.
alter table public.participation_sessions
  add column if not exists pow_required boolean not null default false,
  add column if not exists pow_challenge text,
  add column if not exists pow_difficulty_bits smallint,
  add column if not exists pow_nonce bigint,
  add column if not exists pow_hash text,
  add column if not exists pow_verified_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'participation_sessions_pow_difficulty_check'
  ) then
    alter table public.participation_sessions
      add constraint participation_sessions_pow_difficulty_check
      check (pow_difficulty_bits is null or pow_difficulty_bits = 16);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'participation_sessions_pow_challenge_check'
  ) then
    alter table public.participation_sessions
      add constraint participation_sessions_pow_challenge_check
      check (pow_challenge is null or pow_challenge ~ '^[0-9a-f]{64}$');
  end if;
end $$;

create or replace function public.pxs_start_pow_participation(
  p_user_id uuid,
  p_challenge text,
  p_difficulty_bits smallint default 16
) returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare v_id uuid;
begin
  if p_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_challenge is null or p_challenge !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid proof-of-work challenge' using errcode='22023';
  end if;
  if p_difficulty_bits <> 16 then
    raise exception 'Unsupported proof-of-work difficulty' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  -- Release abandoned sessions after the configured maximum session length.
  update public.participation_sessions
  set status='cancelled',
      ended_at=started_at + make_interval(secs => (
        select max_session_seconds from public.reward_policies where id=1
      )),
      elapsed_seconds=(
        select max_session_seconds from public.reward_policies where id=1
      )
  where user_id=p_user_id and status='active'
    and started_at <= now() - make_interval(secs => (
      select max_session_seconds from public.reward_policies where id=1
    ));

  if exists (
    select 1 from public.participation_sessions
    where user_id=p_user_id and status='active'
  ) then
    raise exception 'An active participation session already exists' using errcode='55000';
  end if;

  insert into public.participation_sessions(
    user_id, pow_required, pow_challenge, pow_difficulty_bits
  ) values (
    p_user_id, true, p_challenge, p_difficulty_bits
  ) returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.pxs_complete_pow_participation(
  p_user_id uuid,
  p_session_id uuid,
  p_nonce bigint
) returns table(
  session_id uuid,
  elapsed_seconds integer,
  credits_awarded numeric,
  credit_status text,
  proof_hash text
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_s public.participation_sessions%rowtype;
  v_p public.reward_policies%rowtype;
  v_now timestamptz := now();
  v_raw bigint;
  v_elapsed integer;
  v_hash text;
  v_earned numeric(30,8) := 0;
  v_today numeric(30,8) := 0;
  v_start timestamptz;
  v_end timestamptz;
begin
  if p_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_session_id is null or p_nonce is null or p_nonce < 0 then
    raise exception 'Valid session and nonce are required' using errcode='22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  select * into v_s
  from public.participation_sessions
  where id=p_session_id and user_id=p_user_id
  for update;

  if not found then raise exception 'Session not found' using errcode='P0002'; end if;

  if v_s.status='completed' then
    return query select v_s.id, v_s.elapsed_seconds, v_s.credits_awarded,
      case when v_s.credits_awarded>0 then 'already_credited' else 'already_completed_no_credit' end,
      v_s.pow_hash;
    return;
  end if;

  if v_s.status <> 'active' then raise exception 'Session is not active' using errcode='55000'; end if;
  if not v_s.pow_required or v_s.pow_challenge is null or v_s.pow_difficulty_bits <> 16 then
    raise exception 'Proof-of-work session is not configured' using errcode='55000';
  end if;
  if v_s.pow_verified_at is not null then raise exception 'Proof already submitted' using errcode='55000'; end if;

  v_hash := encode(digest(v_s.pow_challenge || ':' || p_nonce::text, 'sha256'), 'hex');
  if left(v_hash, 4) <> '0000' then
    raise exception 'Invalid proof-of-work nonce' using errcode='22023';
  end if;

  v_raw := greatest(0, floor(extract(epoch from (v_now-v_s.started_at)))::bigint);
  select * into v_p from public.reward_policies where id=1 for share;

  if v_raw < v_p.min_session_seconds then
    raise exception 'Minimum session duration has not been reached' using errcode='55000';
  end if;

  v_elapsed := least(v_raw, v_p.max_session_seconds)::integer;

  if v_p.enabled and v_p.participation_credits_per_minute > 0 then
    v_start := date_trunc('day', v_now at time zone 'UTC') at time zone 'UTC';
    v_end := v_start + interval '1 day';

    select coalesce(sum(amount),0) into v_today
    from public.reward_ledger
    where user_id=p_user_id and asset_type='PXS_CREDIT'
      and category='participation' and status='confirmed'
      and created_at >= v_start and created_at < v_end;

    v_earned := least(
      floor(v_elapsed::numeric / 60) * v_p.participation_credits_per_minute,
      greatest(0, v_p.max_daily_credits-v_today)
    );
  end if;

  update public.participation_sessions
  set status='completed',
      ended_at=v_now,
      elapsed_seconds=v_elapsed,
      credits_awarded=v_earned,
      pow_nonce=p_nonce,
      pow_hash=v_hash,
      pow_verified_at=v_now
  where id=v_s.id;

  if v_earned > 0 then
    insert into public.reward_ledger(
      user_id, category, asset_type, amount, status,
      reference_type, reference_id, description, metadata
    ) values (
      p_user_id, 'participation', 'PXS_CREDIT', v_earned, 'confirmed',
      'participation_session', v_s.id,
      'Server-verified proof-of-work participation credit; not PXS token mining',
      jsonb_build_object('pow_difficulty_bits',16,'pow_hash',v_hash)
    )
    on conflict(category,reference_type,reference_id) do nothing;
  end if;

  return query select v_s.id, v_elapsed, v_earned,
    case when v_earned>0 then 'credited' else 'no_credit_policy_disabled_or_ineligible' end,
    v_hash;
end;
$$;

-- Prevent the legacy completion RPC from bypassing proof checks on new PoW sessions.
create or replace function public.pxs_complete_participation(
  p_user_id uuid,
  p_session_id uuid
) returns table(
  session_id uuid,
  elapsed_seconds integer,
  credits_awarded numeric,
  credit_status text
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_s public.participation_sessions%rowtype;
  v_p public.reward_policies%rowtype;
  v_now timestamptz := now();
  v_raw bigint;
  v_elapsed integer;
  v_start timestamptz;
  v_end timestamptz;
  v_earned numeric(30,8) := 0;
  v_today numeric(30,8) := 0;
begin
  if p_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
  if p_session_id is null then raise exception 'Session ID is required' using errcode='22004'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));

  select * into v_s from public.participation_sessions
  where id=p_session_id and user_id=p_user_id for update;
  if not found then raise exception 'Session not found' using errcode='P0002'; end if;
  if v_s.pow_required then raise exception 'Proof of work is required for this session' using errcode='55000'; end if;

  if v_s.status='completed' then
    return query select v_s.id,v_s.elapsed_seconds,v_s.credits_awarded,
      case when v_s.credits_awarded>0 then 'already_credited' else 'already_completed_no_credit' end;
    return;
  end if;
  if v_s.status<>'active' then raise exception 'Session is not active' using errcode='55000'; end if;

  select * into v_p from public.reward_policies where id=1 for share;
  v_raw := greatest(0,floor(extract(epoch from(v_now-v_s.started_at)))::bigint);
  v_elapsed := least(v_raw,v_p.max_session_seconds)::integer;

  if v_p.enabled and v_raw>=v_p.min_session_seconds and v_p.participation_credits_per_minute>0 then
    v_start := date_trunc('day',v_now at time zone 'UTC') at time zone 'UTC';
    v_end := v_start+interval '1 day';
    select coalesce(sum(amount),0) into v_today
    from public.reward_ledger
    where user_id=p_user_id and asset_type='PXS_CREDIT'
      and category='participation' and status='confirmed'
      and created_at>=v_start and created_at<v_end;
    v_earned := least(
      floor(v_elapsed::numeric/60)*v_p.participation_credits_per_minute,
      greatest(0,v_p.max_daily_credits-v_today)
    );
  end if;

  update public.participation_sessions
  set status='completed',ended_at=v_now,elapsed_seconds=v_elapsed,credits_awarded=v_earned
  where id=v_s.id;

  if v_earned>0 then
    insert into public.reward_ledger(
      user_id,category,asset_type,amount,status,reference_type,reference_id,description
    ) values (
      p_user_id,'participation','PXS_CREDIT',v_earned,'confirmed',
      'participation_session',v_s.id,
      'Server-calculated participation credit; not PXS token mining'
    ) on conflict(category,reference_type,reference_id) do nothing;
  end if;

  return query select v_s.id,v_elapsed,v_earned,
    case when v_earned>0 then 'credited' else 'no_credit_policy_disabled_or_ineligible' end;
end;
$$;

revoke all on function public.pxs_start_pow_participation(uuid,text,smallint) from public, anon, authenticated;
revoke all on function public.pxs_complete_pow_participation(uuid,uuid,bigint) from public, anon, authenticated;
grant execute on function public.pxs_start_pow_participation(uuid,text,smallint) to service_role;
grant execute on function public.pxs_complete_pow_participation(uuid,uuid,bigint) to service_role;

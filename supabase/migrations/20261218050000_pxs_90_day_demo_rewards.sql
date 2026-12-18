-- Separate, temporary demo rewards for the 90-day PXS community program.
-- These points are not PXS_CREDIT, PXS_TOKEN, transferable value, or a token allocation.
-- The program remains disabled until the owner starts it after deployment verification.

create table if not exists public.demo_program_config (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  daily_claim_points numeric(18,4) not null default 10 check (daily_claim_points >= 0),
  participation_points_per_minute numeric(18,4) not null default 1 check (participation_points_per_minute >= 0),
  referral_points numeric(18,4) not null default 100 check (referral_points >= 0),
  quiz_points numeric(18,4) not null default 25 check (quiz_points >= 0),
  feedback_points numeric(18,4) not null default 50 check (feedback_points >= 0),
  daily_cap_points numeric(18,4) not null default 200 check (daily_cap_points >= 0),
  updated_at timestamptz not null default now(),
  constraint demo_program_window_check check (
    (starts_at is null and ends_at is null) or
    (starts_at is not null and ends_at is not null and ends_at > starts_at)
  )
);

insert into public.demo_program_config(id) values (1)
on conflict (id) do nothing;

create table if not exists public.demo_reward_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('daily_claim','participation','referral','quiz','feedback')),
  points numeric(18,4) not null check (points > 0),
  reference_type text,
  reference_id uuid,
  period_key text,
  description text not null,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  constraint demo_reward_reference_check check (
    (reference_type is null and reference_id is null) or
    (reference_type is not null and reference_id is not null)
  )
);

create unique index if not exists demo_reward_event_once_idx
  on public.demo_reward_ledger(user_id, category, reference_type, reference_id)
  where reference_id is not null;

create unique index if not exists demo_reward_daily_once_idx
  on public.demo_reward_ledger(user_id, category, period_key)
  where category = 'daily_claim' and period_key is not null;

create index if not exists demo_reward_user_created_idx
  on public.demo_reward_ledger(user_id, created_at desc);

alter table public.demo_program_config enable row level security;
alter table public.demo_reward_ledger enable row level security;
revoke all on public.demo_program_config from public, anon, authenticated;
revoke all on public.demo_reward_ledger from public, anon, authenticated;
grant select, insert, update, delete on public.demo_program_config to service_role;
grant select, insert, update, delete on public.demo_reward_ledger to service_role;

create or replace function public.pxs_demo_get_summary(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'program', coalesce((
      select jsonb_build_object(
        'enabled', c.enabled,
        'active', c.enabled and c.starts_at <= now() and c.ends_at > now(),
        'starts_at', c.starts_at,
        'ends_at', c.ends_at,
        'seconds_remaining', greatest(0, floor(extract(epoch from (c.ends_at - now())))::bigint),
        'daily_claim_points', c.daily_claim_points,
        'participation_points_per_minute', c.participation_points_per_minute,
        'referral_points', c.referral_points,
        'quiz_points', c.quiz_points,
        'feedback_points', c.feedback_points,
        'daily_cap_points', c.daily_cap_points
      ) from public.demo_program_config c where c.id = 1
    ), '{}'::jsonb),
    'balance', coalesce((select sum(l.points) from public.demo_reward_ledger l where l.user_id = p_user_id), 0),
    'today_points', coalesce((
      select sum(l.points) from public.demo_reward_ledger l
      where l.user_id = p_user_id
        and l.created_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC'
        and l.created_at < (date_trunc('day', now() at time zone 'UTC') + interval '1 day') at time zone 'UTC'
    ), 0),
    'ledger', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (
        select category, points, description, created_at
        from public.demo_reward_ledger
        where user_id = p_user_id
        order by created_at desc limit 10
      ) x
    ), '[]'::jsonb)
  );
$function$;

create or replace function public.pxs_demo_claim_daily(p_user_id uuid)
returns table(points_awarded numeric, claim_status text, total_balance numeric)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_config public.demo_program_config%rowtype;
  v_day date := (now() at time zone 'UTC')::date;
  v_start timestamptz := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
  v_today numeric(18,4) := 0;
  v_points numeric(18,4) := 0;
  v_existing public.demo_reward_ledger%rowtype;
begin
  if p_user_id is null then raise exception 'User is required' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 90731));
  select * into v_config from public.demo_program_config where id = 1 for share;
  if not found or not v_config.enabled or v_config.starts_at is null
     or now() < v_config.starts_at or now() >= v_config.ends_at then
    return query select 0::numeric, 'program_inactive', coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
    return;
  end if;
  select * into v_existing from public.demo_reward_ledger
   where user_id=p_user_id and category='daily_claim' and period_key=v_day::text;
  if found then
    return query select v_existing.points, 'already_claimed', coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
    return;
  end if;
  select coalesce(sum(points),0) into v_today from public.demo_reward_ledger
   where user_id=p_user_id and created_at >= v_start;
  v_points := least(v_config.daily_claim_points, greatest(0, v_config.daily_cap_points-v_today));
  if v_points <= 0 then
    return query select 0::numeric, 'daily_cap_reached', coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
    return;
  end if;
  insert into public.demo_reward_ledger(user_id,category,points,period_key,description,metadata)
  values(p_user_id,'daily_claim',v_points,v_day::text,'Daily PXS community demo points',jsonb_build_object('program','90_day_community'));
  return query select v_points, 'credited', coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
end;
$function$;

create or replace function public.pxs_demo_award_event(
  p_user_id uuid,
  p_event_type text,
  p_reference_id uuid
)
returns table(points_awarded numeric, award_status text, total_balance numeric)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_config public.demo_program_config%rowtype;
  v_existing public.demo_reward_ledger%rowtype;
  v_category text;
  v_points numeric(18,4) := 0;
  v_today numeric(18,4) := 0;
  v_start timestamptz := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
  v_event_created timestamptz;
  v_elapsed integer;
  v_task_type text;
begin
  if p_user_id is null or p_reference_id is null then
    raise exception 'User and event reference are required' using errcode = '22023';
  end if;
  if p_event_type not in ('participation','referral','task') then
    raise exception 'Unsupported demo reward event' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 90731));
  select * into v_config from public.demo_program_config where id=1 for share;
  if not found or not v_config.enabled or v_config.starts_at is null
     or now() < v_config.starts_at or now() >= v_config.ends_at then
    return query select 0::numeric,'program_inactive',coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
    return;
  end if;

  if p_event_type='participation' then
    select s.started_at, s.elapsed_seconds into v_event_created, v_elapsed
      from public.participation_sessions s
      where s.id=p_reference_id and s.user_id=p_user_id
        and s.status='completed' and s.pow_verified_at is not null;
    if not found or v_event_created < v_config.starts_at then
      return query select 0::numeric,'event_not_eligible',coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
      return;
    end if;
    v_category := 'participation';
    v_points := floor(greatest(0,coalesce(v_elapsed,0))::numeric / 60) * v_config.participation_points_per_minute;
  elsif p_event_type='referral' then
    select invitee_profile.created_at into v_event_created
      from public.referrals r
      join public.profiles invitee_profile on invitee_profile.id = r.invitee_id
      where r.id=p_reference_id and r.inviter_id=p_user_id and r.status='qualified'
        and exists (
          select 1 from public.participation_sessions invitee_session
          where invitee_session.user_id = r.invitee_id
            and invitee_session.status = 'completed'
            and invitee_session.pow_verified_at is not null
            and invitee_session.started_at >= v_config.starts_at
        );
    if not found or v_event_created < v_config.starts_at then
      return query select 0::numeric,'event_not_eligible',coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
      return;
    end if;
    v_category := 'referral';
    v_points := v_config.referral_points;
  else
    select s.submitted_at, t.task_type into v_event_created, v_task_type
      from public.task_submissions s join public.earning_tasks t on t.id=s.task_id
      where s.id=p_reference_id and s.user_id=p_user_id and s.status='approved';
    if not found or v_event_created < v_config.starts_at then
      return query select 0::numeric,'event_not_eligible',coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
      return;
    end if;
    if v_task_type='quiz' then
      v_category := 'quiz'; v_points := v_config.quiz_points;
    else
      v_category := 'feedback'; v_points := v_config.feedback_points;
    end if;
  end if;

  select * into v_existing from public.demo_reward_ledger
   where user_id=p_user_id and category=v_category and reference_type=p_event_type and reference_id=p_reference_id;
  if found then
    return query select v_existing.points,'already_awarded',coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
    return;
  end if;
  if v_points <= 0 then
    return query select 0::numeric,'zero_rate',coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
    return;
  end if;

  select coalesce(sum(points),0) into v_today from public.demo_reward_ledger
   where user_id=p_user_id and created_at >= v_start;
  v_points := least(v_points,greatest(0,v_config.daily_cap_points-v_today));
  if v_points <= 0 then
    return query select 0::numeric,'daily_cap_reached',coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
    return;
  end if;

  insert into public.demo_reward_ledger(user_id,category,points,reference_type,reference_id,description,metadata)
  values(
    p_user_id,v_category,v_points,p_event_type,p_reference_id,
    case v_category
      when 'participation' then 'Verified browser proof participation demo points'
      when 'referral' then 'Qualified community referral demo points'
      when 'quiz' then 'PXS learning quiz demo points'
      else 'Approved community feedback demo points'
    end,
    jsonb_build_object('program','90_day_community','not_token',true)
  );
  return query select v_points,'credited',coalesce((select sum(points) from public.demo_reward_ledger where user_id=p_user_id),0);
end;
$function$;

revoke all on function public.pxs_demo_get_summary(uuid) from public, anon, authenticated;
revoke all on function public.pxs_demo_claim_daily(uuid) from public, anon, authenticated;
revoke all on function public.pxs_demo_award_event(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.pxs_demo_get_summary(uuid) to service_role;
grant execute on function public.pxs_demo_claim_daily(uuid) to service_role;
grant execute on function public.pxs_demo_award_event(uuid,text,uuid) to service_role;

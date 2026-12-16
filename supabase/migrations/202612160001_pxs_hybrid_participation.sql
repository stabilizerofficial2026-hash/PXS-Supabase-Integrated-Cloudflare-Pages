
-- PXS Hybrid Participation foundation
-- Off-chain credits are NOT PXS tokens. Token distribution is a separate future workflow.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  referral_code text not null unique default upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 10)),
  referred_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','support')),
  created_at timestamptz not null default now()
);

create table if not exists public.reward_policies (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  daily_base_credits numeric(24,8) not null default 0 check (daily_base_credits >= 0),
  participation_credits_per_minute numeric(24,8) not null default 0 check (participation_credits_per_minute >= 0),
  referral_credits_per_qualified numeric(24,8) not null default 0 check (referral_credits_per_qualified >= 0),
  max_daily_credits numeric(24,8) not null default 0 check (max_daily_credits >= 0),
  min_session_seconds integer not null default 300 check (min_session_seconds >= 0),
  max_session_seconds integer not null default 28800 check (max_session_seconds > 0),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into public.reward_policies (id) values (1) on conflict (id) do nothing;

create table if not exists public.participation_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active','completed','cancelled')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  elapsed_seconds integer,
  credits_awarded numeric(24,8) not null default 0 check (credits_awarded >= 0),
  created_at timestamptz not null default now(),
  check ((status = 'active' and ended_at is null) or (status <> 'active' and ended_at is not null))
);
create index if not exists participation_sessions_user_started_idx
  on public.participation_sessions(user_id, started_at desc);

create table if not exists public.reward_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('daily_base','participation','referral','admin_adjustment','token_distribution')),
  asset_type text not null check (asset_type in ('PXS_CREDIT','PXS_TOKEN')),
  amount numeric(24,8) not null check (amount > 0),
  status text not null default 'confirmed' check (status in ('pending','confirmed','reversed')),
  reference_type text,
  reference_id uuid,
  description text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);
create index if not exists reward_ledger_user_created_idx
  on public.reward_ledger(user_id, created_at desc);
create unique index if not exists reward_ledger_reference_unique
  on public.reward_ledger(category, reference_type, reference_id)
  where reference_id is not null;

create table if not exists public.daily_base_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  claim_date date not null default (timezone('utc', now())::date),
  credits_awarded numeric(24,8) not null default 0 check (credits_awarded >= 0),
  created_at timestamptz not null default now(),
  unique(user_id, claim_date)
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references auth.users(id) on delete cascade,
  invitee_id uuid not null unique references auth.users(id) on delete cascade,
  status text not null default 'registered' check (status in ('registered','qualified','rejected')),
  qualified_at timestamptz,
  created_at timestamptz not null default now(),
  check (inviter_id <> invitee_id)
);
create index if not exists referrals_inviter_created_idx on public.referrals(inviter_id, created_at desc);

create table if not exists public.nodes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  node_key text not null unique,
  display_name text,
  status text not null default 'pending' check (status in ('pending','active','paused','offline','revoked')),
  protocol text,
  created_at timestamptz not null default now(),
  last_heartbeat_at timestamptz
);
create table if not exists public.node_heartbeats (
  id bigserial primary key,
  node_id uuid not null references public.nodes(id) on delete cascade,
  observed_at timestamptz not null default now(),
  telemetry jsonb not null default '{}'::jsonb
);
create index if not exists node_heartbeats_node_observed_idx on public.node_heartbeats(node_id, observed_at desc);

create or replace function public.is_px_admin()
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_roles where user_id = auth.uid() and role in ('owner','admin'));
$$;

create or replace function public.handle_new_px_user()
returns trigger language plpgsql security definer
set search_path = public
as $$
declare
  inviter uuid;
  invite_code text;
begin
  invite_code := nullif(new.raw_user_meta_data->>'referral_code','');
  if invite_code is not null then
    select id into inviter from public.profiles where referral_code = upper(invite_code);
  end if;
  insert into public.profiles(id, display_name, referred_by)
  values (new.id, nullif(new.raw_user_meta_data->>'full_name',''), inviter)
  on conflict (id) do nothing;
  if inviter is not null and inviter <> new.id then
    insert into public.referrals(inviter_id, invitee_id)
    values (inviter, new.id)
    on conflict (invitee_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_px on auth.users;
create trigger on_auth_user_created_px
after insert on auth.users
for each row execute procedure public.handle_new_px_user();

create or replace function public.start_px_participation()
returns uuid language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  session_id uuid;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.participation_sessions where user_id = uid and status = 'active') then
    raise exception 'An active participation session already exists';
  end if;
  insert into public.participation_sessions(user_id) values (uid) returning id into session_id;
  return session_id;
end;
$$;

create or replace function public.complete_px_participation(p_session_id uuid)
returns table(session_id uuid, elapsed_seconds integer, credits_awarded numeric, credit_status text)
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  s public.participation_sessions%rowtype;
  p public.reward_policies%rowtype;
  elapsed integer;
  already_today numeric(24,8);
  earned numeric(24,8) := 0;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  select * into s from public.participation_sessions
    where id = p_session_id and user_id = uid for update;
  if not found then raise exception 'Session not found'; end if;
  if s.status <> 'active' then raise exception 'Session is not active'; end if;

  elapsed := greatest(0, floor(extract(epoch from (now() - s.started_at)))::integer);
  select * into p from public.reward_policies where id = 1;
  if p.enabled and elapsed >= p.min_session_seconds then
    elapsed := least(elapsed, p.max_session_seconds);
    select coalesce(sum(amount),0) into already_today
      from public.reward_ledger
      where user_id = uid and asset_type = 'PXS_CREDIT'
        and category = 'participation' and status = 'confirmed'
        and created_at >= date_trunc('day', now());
    earned := least(
      (floor(elapsed / 60.0) * p.participation_credits_per_minute),
      greatest(0, p.max_daily_credits - already_today)
    );
  end if;

  update public.participation_sessions
    set status='completed', ended_at=now(), elapsed_seconds=elapsed, credits_awarded=earned
    where id=s.id;

  if earned > 0 then
    insert into public.reward_ledger(user_id, category, asset_type, amount, status,
      reference_type, reference_id, description)
    values (uid, 'participation', 'PXS_CREDIT', earned, 'confirmed',
      'participation_session', s.id, 'Server-calculated participation credit');
  end if;

  return query select s.id, elapsed, earned,
    case when earned > 0 then 'credited' else 'no_credit_policy_disabled_or_ineligible' end;
end;
$$;

create or replace function public.claim_px_daily_base()
returns table(claim_id uuid, credits_awarded numeric, claim_status text)
language plpgsql security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  p public.reward_policies%rowtype;
  claim_row public.daily_base_claims%rowtype;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  select * into p from public.reward_policies where id=1;
  if not p.enabled or p.daily_base_credits <= 0 then
    return query select null::uuid, 0::numeric, 'policy_disabled_or_unconfigured';
    return;
  end if;
  insert into public.daily_base_claims(user_id, claim_date, credits_awarded)
    values (uid, timezone('utc', now())::date, p.daily_base_credits)
    on conflict (user_id, claim_date) do nothing;
  select * into claim_row from public.daily_base_claims
    where user_id=uid and claim_date=timezone('utc', now())::date;
  if claim_row.created_at::date = timezone('utc', now())::date
     and claim_row.credits_awarded > 0
     and not exists (select 1 from public.reward_ledger
       where category='daily_base' and reference_type='daily_base_claim' and reference_id=claim_row.id) then
    insert into public.reward_ledger(user_id, category, asset_type, amount, status,
      reference_type, reference_id, description)
    values (uid, 'daily_base', 'PXS_CREDIT', claim_row.credits_awarded, 'confirmed',
      'daily_base_claim', claim_row.id, 'Server-issued daily participation credit');
    return query select claim_row.id, claim_row.credits_awarded, 'credited';
  else
    return query select claim_row.id, claim_row.credits_awarded, 'already_claimed';
  end if;
end;
$$;

create or replace function public.admin_qualify_px_referral(p_referral_id uuid)
returns table(referral_id uuid, status text, credits_awarded numeric)
language plpgsql security definer
set search_path = public
as $$
declare
  r public.referrals%rowtype;
  p public.reward_policies%rowtype;
  amount numeric(24,8) := 0;
begin
  if not public.is_px_admin() then raise exception 'Admin access required'; end if;
  select * into r from public.referrals where id=p_referral_id for update;
  if not found then raise exception 'Referral not found'; end if;
  if r.status='rejected' then raise exception 'Rejected referral cannot qualify'; end if;
  if r.status='qualified' then
    return query select r.id, r.status, coalesce((select amount from public.reward_ledger
      where category='referral' and reference_type='referral' and reference_id=r.id),0);
    return;
  end if;
  select * into p from public.reward_policies where id=1;
  update public.referrals set status='qualified', qualified_at=now() where id=r.id;
  if p.enabled and p.referral_credits_per_qualified > 0 then
    amount := p.referral_credits_per_qualified;
    insert into public.reward_ledger(user_id, category, asset_type, amount, status,
      reference_type, reference_id, description, created_by)
    values (r.inviter_id, 'referral', 'PXS_CREDIT', amount, 'confirmed',
      'referral', r.id, 'Admin-qualified referral credit', auth.uid())
    on conflict do nothing;
  end if;
  return query select r.id, 'qualified'::text, amount;
end;
$$;

create or replace function public.get_my_px_summary()
returns jsonb language plpgsql stable security definer
set search_path = public
as $$
declare uid uuid := auth.uid(); result jsonb;
begin
  if uid is null then raise exception 'Authentication required'; end if;
  select jsonb_build_object(
    'profile', (select jsonb_build_object('display_name', display_name, 'referral_code', referral_code)
                from public.profiles where id=uid),
    'credit_balance', coalesce((select sum(case when status='confirmed' then amount else 0 end)
                from public.reward_ledger where user_id=uid and asset_type='PXS_CREDIT'),0),
    'token_distribution_total', coalesce((select sum(case when status='confirmed' then amount else 0 end)
                from public.reward_ledger where user_id=uid and asset_type='PXS_TOKEN' and category='token_distribution'),0),
    'active_node_count', (select count(*) from public.nodes where owner_id=uid and status='active')
  ) into result;
  return result;
end;
$$;

alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
alter table public.reward_policies enable row level security;
alter table public.participation_sessions enable row level security;
alter table public.reward_ledger enable row level security;
alter table public.referrals enable row level security;
alter table public.daily_base_claims enable row level security;
alter table public.nodes enable row level security;
alter table public.node_heartbeats enable row level security;

create policy "profiles_read_self_or_admin" on public.profiles for select
using (id = auth.uid() or public.is_px_admin());
create policy "profiles_update_self" on public.profiles for update
using (id = auth.uid()) with check (id = auth.uid());
create policy "admins_read_roles" on public.admin_roles for select using (user_id = auth.uid() or public.is_px_admin());
create policy "policy_read_authenticated" on public.reward_policies for select to authenticated using (true);
create policy "policy_admin_write" on public.reward_policies for all to authenticated
using (public.is_px_admin()) with check (public.is_px_admin());
create policy "sessions_read_self_or_admin" on public.participation_sessions for select
using (user_id = auth.uid() or public.is_px_admin());
create policy "ledger_read_self_or_admin" on public.reward_ledger for select
using (user_id = auth.uid() or public.is_px_admin());
create policy "daily_claims_read_self_or_admin" on public.daily_base_claims for select using (user_id = auth.uid() or public.is_px_admin());
create policy "referrals_read_participants_or_admin" on public.referrals for select
using (inviter_id = auth.uid() or invitee_id = auth.uid() or public.is_px_admin());
create policy "nodes_read_owner_or_admin" on public.nodes for select
using (owner_id = auth.uid() or public.is_px_admin());
create policy "heartbeats_read_owner_or_admin" on public.node_heartbeats for select
using (exists (select 1 from public.nodes n where n.id=node_id and (n.owner_id=auth.uid() or public.is_px_admin())));

-- No client-side INSERT/UPDATE/DELETE policies for ledgers, sessions, referrals or telemetry.
-- Writes are restricted to security-definer RPCs / trusted service-role functions.
revoke all on public.admin_roles from anon, authenticated;
revoke insert, update, delete on public.reward_ledger from anon, authenticated;
revoke insert, update, delete on public.participation_sessions from anon, authenticated;
revoke insert, update, delete on public.referrals from anon, authenticated;
revoke insert, update, delete on public.daily_base_claims from anon, authenticated;
revoke insert, update, delete on public.nodes from anon, authenticated;
revoke insert, update, delete on public.node_heartbeats from anon, authenticated;

grant select on public.profiles, public.reward_policies, public.participation_sessions,
  public.reward_ledger, public.referrals, public.nodes, public.node_heartbeats,
  public.daily_base_claims to authenticated;
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;
grant execute on function public.start_px_participation() to authenticated;
grant execute on function public.complete_px_participation(uuid) to authenticated;
grant execute on function public.get_my_px_summary() to authenticated;
grant execute on function public.claim_px_daily_base() to authenticated;
grant execute on function public.admin_qualify_px_referral(uuid) to authenticated;

-- Owner-controlled member badge administration in canonical Supabase Auth project A.
-- Only the bootstrapped owner/admin roles can promote or demote a member badge.
create table if not exists public.member_admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin')),
  granted_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.member_admin_roles enable row level security;
revoke all on table public.member_admin_roles from public, anon, authenticated;

insert into public.member_admin_roles (user_id, role, granted_by)
values ('d8c521e4-ec40-4af4-96a6-1dff472ade6d'::uuid, 'owner', 'd8c521e4-ec40-4af4-96a6-1dff472ade6d'::uuid)
on conflict (user_id) do update set role = 'owner';

create table if not exists public.member_admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id),
  member_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action = 'badge_changed'),
  reason text not null check (char_length(reason) between 5 and 500),
  old_values jsonb not null default '{}'::jsonb,
  new_values jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists member_admin_audit_log_created_idx
  on public.member_admin_audit_log (created_at desc);
alter table public.member_admin_audit_log enable row level security;
revoke all on table public.member_admin_audit_log from public, anon, authenticated;

create or replace function public.pxs_admin_set_member_badge(
  p_member_id uuid, p_badge text, p_reason text
)
returns table(member_id uuid, nickname text, badge_name text, updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_old_badge text;
  v_nickname text;
  v_updated_at timestamptz;
begin
  if v_actor is null or not exists (
    select 1 from public.member_admin_roles r
    where r.user_id = v_actor and r.role in ('owner', 'admin')
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_badge not in ('Copper', 'Bronze', 'Silver', 'Gold', 'Diamond') then
    raise exception 'Invalid badge level' using errcode = '22023';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 or char_length(btrim(p_reason)) > 500 then
    raise exception 'A reason of 5 to 500 characters is required' using errcode = '22023';
  end if;
  select mp.badge_name, mp.nickname into v_old_badge, v_nickname
  from public.member_profiles mp where mp.id = p_member_id for update;
  if not found then
    raise exception 'Member profile not found' using errcode = 'P0002';
  end if;
  if v_old_badge is distinct from p_badge then
    update public.member_profiles set badge_name = p_badge, updated_at = now()
    where id = p_member_id returning public.member_profiles.updated_at into v_updated_at;
    insert into public.member_admin_audit_log(actor_id, member_id, action, reason, old_values, new_values)
    values (v_actor, p_member_id, 'badge_changed', btrim(p_reason),
      jsonb_build_object('badge_name', v_old_badge), jsonb_build_object('badge_name', p_badge));
  else
    select mp.updated_at into v_updated_at from public.member_profiles mp where mp.id = p_member_id;
  end if;
  return query select p_member_id, v_nickname, p_badge, v_updated_at;
end;
$$;
revoke all on function public.pxs_admin_set_member_badge(uuid, text, text) from public, anon;
grant execute on function public.pxs_admin_set_member_badge(uuid, text, text) to authenticated;

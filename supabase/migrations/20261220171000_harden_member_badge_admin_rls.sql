-- Replace the initial badge RPC with a SECURITY INVOKER implementation.
-- Admin-only RLS and column grants authorize badge updates; a non-callable trigger
-- function writes the audit record atomically with each actual badge change.
grant select on public.member_admin_roles to authenticated;
drop policy if exists "Member admins can read their own role" on public.member_admin_roles;
create policy "Member admins can read their own role"
  on public.member_admin_roles for select to authenticated
  using ((select auth.uid()) = user_id);

grant update (badge_name) on public.member_profiles to authenticated;
drop policy if exists "Authorized admins can update member badges" on public.member_profiles;
create policy "Authorized admins can update member badges"
  on public.member_profiles for update to authenticated
  using (exists (
    select 1 from public.member_admin_roles r
    where r.user_id = (select auth.uid()) and r.role in ('owner','admin')
  ))
  with check (exists (
    select 1 from public.member_admin_roles r
    where r.user_id = (select auth.uid()) and r.role in ('owner','admin')
  ));

create or replace function public.pxs_log_member_badge_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_reason text := current_setting('pxs.badge_reason', true);
begin
  if v_actor is null or not exists (
    select 1 from public.member_admin_roles r
    where r.user_id = v_actor and r.role in ('owner','admin')
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if v_reason is null or char_length(btrim(v_reason)) < 5 or char_length(btrim(v_reason)) > 500 then
    raise exception 'A reason of 5 to 500 characters is required' using errcode = '22023';
  end if;
  insert into public.member_admin_audit_log(actor_id, member_id, action, reason, old_values, new_values)
  values (v_actor, new.id, 'badge_changed', btrim(v_reason),
    jsonb_build_object('badge_name', old.badge_name), jsonb_build_object('badge_name', new.badge_name));
  return new;
end;
$$;
revoke all on function public.pxs_log_member_badge_change() from public, anon, authenticated;
drop trigger if exists pxs_log_member_badge_change on public.member_profiles;
create trigger pxs_log_member_badge_change
  after update of badge_name on public.member_profiles
  for each row when (old.badge_name is distinct from new.badge_name)
  execute function public.pxs_log_member_badge_change();

create or replace function public.pxs_admin_set_member_badge(p_member_id uuid, p_badge text, p_reason text)
returns table(member_id uuid, nickname text, badge_name text, updated_at timestamptz)
language plpgsql security invoker set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_nickname text;
  v_updated_at timestamptz;
begin
  if v_actor is null or not exists (
    select 1 from public.member_admin_roles r
    where r.user_id = v_actor and r.role in ('owner','admin')
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_badge not in ('Copper','Bronze','Silver','Gold','Diamond') then
    raise exception 'Invalid badge level' using errcode = '22023';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 or char_length(btrim(p_reason)) > 500 then
    raise exception 'A reason of 5 to 500 characters is required' using errcode = '22023';
  end if;
  select mp.nickname into v_nickname from public.member_profiles mp
    where mp.id = p_member_id for update;
  if not found then raise exception 'Member profile not found' using errcode = 'P0002'; end if;
  perform set_config('pxs.badge_reason', btrim(p_reason), true);
  update public.member_profiles mp set badge_name = p_badge, updated_at = now()
    where mp.id = p_member_id returning mp.updated_at into v_updated_at;
  return query select p_member_id, v_nickname, p_badge, v_updated_at;
end;
$$;
revoke all on function public.pxs_admin_set_member_badge(uuid,text,text) from public, anon;
grant execute on function public.pxs_admin_set_member_badge(uuid,text,text) to authenticated;

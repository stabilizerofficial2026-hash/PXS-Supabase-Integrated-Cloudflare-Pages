-- Keep the SECURITY INVOKER badge RPC within its badge_name column grant.
-- The BEFORE trigger stamps updated_at only after an authorized badge change.
create or replace function public.pxs_guard_member_badge_update()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if old.badge_name is distinct from new.badge_name then
    if not exists (
      select 1 from public.member_admin_roles r
      where r.user_id = auth.uid() and r.role in ('owner','admin')
    ) then
      raise exception 'Only authorized administrators can change member badges'
        using errcode = '42501';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke all on function public.pxs_guard_member_badge_update() from public, anon, authenticated;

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
  update public.member_profiles mp set badge_name = p_badge
    where mp.id = p_member_id returning mp.updated_at into v_updated_at;
  return query select p_member_id, v_nickname, p_badge, v_updated_at;
end;
$$;
revoke all on function public.pxs_admin_set_member_badge(uuid,text,text) from public, anon;
grant execute on function public.pxs_admin_set_member_badge(uuid,text,text) to authenticated;

-- Enforce administrator-only badge changes even though authenticated users have
-- a column-level grant used by the SECURITY INVOKER administration RPC.
create or replace function public.pxs_guard_member_badge_update()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if old.badge_name is distinct from new.badge_name and not exists (
    select 1 from public.member_admin_roles r
    where r.user_id = auth.uid() and r.role in ('owner','admin')
  ) then
    raise exception 'Only authorized administrators can change member badges'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.pxs_guard_member_badge_update() from public, anon, authenticated;
drop trigger if exists pxs_guard_member_badge_update on public.member_profiles;
create trigger pxs_guard_member_badge_update
  before update of badge_name on public.member_profiles
  for each row execute function public.pxs_guard_member_badge_update();

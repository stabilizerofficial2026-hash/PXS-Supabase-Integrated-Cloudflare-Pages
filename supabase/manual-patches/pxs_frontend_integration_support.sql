-- Already applied directly to connected project erwampzcvcsmftfqjwyi.
-- Kept here as a reproducibility/reference patch; do not run twice blindly.

create or replace function private.get_my_px_reward_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_result jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  select jsonb_build_object(
    'enabled', rp.enabled,
    'daily_base_credits', rp.daily_base_credits,
    'min_session_seconds', rp.min_session_seconds,
    'max_session_seconds', rp.max_session_seconds
  ) into v_result
  from public.reward_policies rp where rp.id = 1;
  return coalesce(v_result, jsonb_build_object(
    'enabled', false, 'daily_base_credits', 0,
    'min_session_seconds', 300, 'max_session_seconds', 28800
  ));
end;
$function$;

revoke all on function private.get_my_px_reward_status() from public, anon, authenticated;
grant execute on function private.get_my_px_reward_status() to authenticated;

create or replace function public.get_my_px_reward_status()
returns jsonb
language sql
stable
security invoker
set search_path = pg_catalog, public, private
as $function$
  select private.get_my_px_reward_status();
$function$;

revoke all on function public.get_my_px_reward_status() from public, anon, authenticated;
grant execute on function public.get_my_px_reward_status() to authenticated;
grant select on public.nodes, public.node_heartbeats to authenticated;
notify pgrst, 'reload schema';

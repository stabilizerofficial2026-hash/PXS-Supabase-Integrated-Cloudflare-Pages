create or replace function public.pxs_consume_api_rate_limit(
  p_user_id uuid,
  p_action text,
  p_window_seconds integer,
  p_limit integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, private
as $function$
declare
  v_count integer;
begin
  if p_user_id is null
     or p_action not in (
       'dashboard','start','complete','cancel','claim_daily',
       'admin_overview','admin_list_referrals','admin_qualify_referral','admin_reject_referral'
     )
     or p_window_seconds < 10 or p_window_seconds > 3600
     or p_limit < 1 or p_limit > 1000 then
    raise exception 'Invalid rate limit parameters';
  end if;

  insert into private.pxs_api_rate_limits as current_limit
    (user_id, action, window_started_at, request_count)
  values (p_user_id, p_action, clock_timestamp(), 1)
  on conflict (user_id, action) do update
    set request_count = case
          when current_limit.window_started_at <= clock_timestamp() - make_interval(secs => p_window_seconds) then 1
          else current_limit.request_count + 1
        end,
        window_started_at = case
          when current_limit.window_started_at <= clock_timestamp() - make_interval(secs => p_window_seconds) then clock_timestamp()
          else current_limit.window_started_at
        end
  returning request_count into v_count;

  return v_count <= p_limit;
end;
$function$;

revoke all on function public.pxs_consume_api_rate_limit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.pxs_consume_api_rate_limit(uuid, text, integer, integer) to service_role;

-- Keep the database rate-limit action allow-list in sync with the deployed
-- pxs-rewards-api Edge Function. The previous list rejected tasks, wallet and
-- demo-faucet actions, which surfaced as HTTP 503 responses.
create or replace function public.pxs_consume_api_rate_limit(
  p_user_id uuid,
  p_action text,
  p_window_seconds integer,
  p_limit integer
) returns boolean
language plpgsql
security definer
set search_path = pg_catalog, private
as $function$
declare
  v_count integer;
begin
  if p_user_id is null
     or p_action is null
     or p_action not in (
       'dashboard',
       'start',
       'complete',
       'cancel',
       'claim_daily',
       'tasks_list',
       'task_submit',
       'wallet_challenge',
       'wallet_verify',
       'wallet_status',
       'admin_overview',
       'admin_list_referrals',
       'admin_qualify_referral',
       'admin_reject_referral',
       'admin_list_task_submissions',
       'admin_review_task_submission',
       'demo_claim_daily'
     )
     or p_window_seconds is null or p_window_seconds < 10 or p_window_seconds > 3600
     or p_limit is null or p_limit < 1 or p_limit > 1000 then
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

revoke all on function public.pxs_consume_api_rate_limit(uuid,text,integer,integer) from public, anon, authenticated;
grant execute on function public.pxs_consume_api_rate_limit(uuid,text,integer,integer) to service_role;

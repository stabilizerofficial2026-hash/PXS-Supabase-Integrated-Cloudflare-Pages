-- Server-side per-user/action API rate limits for the PXS rewards Edge Function.
-- No browser role receives access to this table or RPC.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.pxs_api_rate_limits (
  user_id uuid not null,
  action text not null,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (user_id, action)
);

-- Defense in depth: browser roles have no schema/table grants; service_role accesses via the API.
alter table private.pxs_api_rate_limits enable row level security;

revoke all on table private.pxs_api_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on table private.pxs_api_rate_limits to service_role;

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
     or p_action not in ('dashboard','start','complete','cancel','claim_daily')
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

revoke all on function public.pxs_consume_api_rate_limit(uuid,text,integer,integer) from public, anon, authenticated;
grant execute on function public.pxs_consume_api_rate_limit(uuid,text,integer,integer) to service_role;

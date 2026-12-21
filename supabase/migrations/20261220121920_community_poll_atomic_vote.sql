-- Recovered from the live migration history (rewards project, version 20261220121920).
-- Already applied to the live database. Kept here so the repo matches production.

create or replace function public.pxs_cast_community_poll_vote(p_poll_id uuid, p_option_id uuid, p_user_id uuid)
returns void
language plpgsql
security invoker
set search_path = pg_catalog, public
as $function$
declare v_status text; v_closes_at timestamptz;
begin
 if p_poll_id is null or p_option_id is null or p_user_id is null then
  raise exception 'Poll, option, and member are required' using errcode='22023';
 end if;
 select status, closes_at into v_status, v_closes_at
 from public.community_polls where id=p_poll_id for update;
 if not found or v_status <> 'open' or (v_closes_at is not null and v_closes_at <= now()) then
  raise exception 'Poll is closed or unavailable' using errcode='P0001';
 end if;
 if not exists(select 1 from public.community_poll_options where id=p_option_id and poll_id=p_poll_id) then
  raise exception 'Option does not belong to poll' using errcode='22023';
 end if;
 insert into public.community_poll_votes(poll_id,option_id,user_id) values(p_poll_id,p_option_id,p_user_id);
end;
$function$;
revoke all on function public.pxs_cast_community_poll_vote(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.pxs_cast_community_poll_vote(uuid,uuid,uuid) to service_role;

-- Fix ambiguous OUT parameter "status" references in community moderation.
-- The returned table includes a column named status, so table reads must be qualified.
create or replace function public.pxs_moderate_community_content(
  p_actor_id uuid,
  p_target_type text,
  p_target_id uuid,
  p_status text,
  p_reason text default null
)
returns table(target_id uuid, status text, changed boolean)
language plpgsql
set search_path = ''
as $function$
declare
  v_old_status text;
  v_new_status text;
begin
  if p_actor_id is null or not exists (
    select 1 from public.admin_roles ar
    where ar.user_id = p_actor_id and ar.role in ('owner','admin')
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_target_type not in ('post','comment')
     or p_status not in ('published','hidden','removed')
     or p_target_id is null then
    raise exception 'Invalid moderation request' using errcode = '22023';
  end if;

  if p_reason is not null and char_length(p_reason) > 500 then
    raise exception 'Moderation reason too long' using errcode = '22023';
  end if;

  if p_target_type = 'post' then
    select cp.status into v_old_status
      from public.community_posts cp
      where cp.id = p_target_id for update;
    if not found then raise exception 'Content not found' using errcode = 'P0002'; end if;
    update public.community_posts cp
      set status = p_status, updated_at = now()
      where cp.id = p_target_id;
  else
    select cc.status into v_old_status
      from public.community_comments cc
      where cc.id = p_target_id for update;
    if not found then raise exception 'Content not found' using errcode = 'P0002'; end if;
    update public.community_comments cc
      set status = p_status
      where cc.id = p_target_id;
  end if;

  v_new_status := p_status;
  insert into public.admin_audit_log(
    actor_id, action, target_type, target_id, reason, old_values, new_values
  ) values (
    p_actor_id, 'community_' || p_status, p_target_type, p_target_id,
    nullif(trim(p_reason), ''),
    jsonb_build_object('status', v_old_status),
    jsonb_build_object('status', v_new_status)
  );

  return query select p_target_id, v_new_status, v_old_status is distinct from v_new_status;
end;
$function$;

revoke all on function public.pxs_moderate_community_content(uuid,text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.pxs_moderate_community_content(uuid,text,uuid,text,text) to service_role;

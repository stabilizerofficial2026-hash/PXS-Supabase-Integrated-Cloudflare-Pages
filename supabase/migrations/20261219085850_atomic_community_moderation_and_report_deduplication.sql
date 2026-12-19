create unique index if not exists community_reports_one_open_per_reporter_target
  on public.community_reports (reporter_id, target_type, target_id)
  where status = 'open';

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
as $$
declare
  v_old_status text;
  v_new_status text;
begin
  if p_actor_id is null or not exists (
    select 1 from public.admin_roles
    where user_id = p_actor_id and role in ('owner','admin')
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
    select status into v_old_status from public.community_posts
      where id = p_target_id for update;
    if not found then raise exception 'Content not found' using errcode = 'P0002'; end if;
    update public.community_posts set status = p_status, updated_at = now()
      where id = p_target_id;
  else
    select status into v_old_status from public.community_comments
      where id = p_target_id for update;
    if not found then raise exception 'Content not found' using errcode = 'P0002'; end if;
    update public.community_comments set status = p_status
      where id = p_target_id;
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
$$;

create or replace function public.pxs_create_community_report(
  p_reporter_id uuid,
  p_target_type text,
  p_target_id uuid,
  p_reason text
)
returns table(report_id uuid, report_status text, created_at timestamptz, already_exists boolean)
language plpgsql
set search_path = ''
as $$
declare
  v_existing public.community_reports%rowtype;
  v_id uuid;
  v_created timestamptz;
begin
  if p_reporter_id is null or p_target_id is null
     or p_target_type not in ('post','comment')
     or p_reason is null or char_length(trim(p_reason)) < 10
     or char_length(trim(p_reason)) > 500 then
    raise exception 'Invalid report request' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    p_reporter_id::text || ':' || p_target_type || ':' || p_target_id::text, 71721
  ));

  if p_target_type = 'post' then
    perform 1 from public.community_posts
      where id = p_target_id and status = 'published';
  else
    perform 1 from public.community_comments
      where id = p_target_id and status = 'published';
  end if;
  if not found then
    raise exception 'Reported content is unavailable' using errcode = 'P0002';
  end if;

  select * into v_existing from public.community_reports
    where reporter_id = p_reporter_id and target_type = p_target_type
      and target_id = p_target_id and status = 'open'
    order by created_at desc limit 1;
  if found then
    return query select v_existing.id, v_existing.status, v_existing.created_at, true;
    return;
  end if;

  insert into public.community_reports(reporter_id,target_type,target_id,reason)
    values(p_reporter_id,p_target_type,p_target_id,trim(p_reason))
    returning id, community_reports.created_at into v_id,v_created;

  return query select v_id, 'open'::text, v_created, false;
end;
$$;

revoke all on function public.pxs_moderate_community_content(uuid,text,uuid,text,text) from public, anon, authenticated;
grant execute on function public.pxs_moderate_community_content(uuid,text,uuid,text,text) to service_role;
revoke all on function public.pxs_create_community_report(uuid,text,uuid,text) from public, anon, authenticated;
grant execute on function public.pxs_create_community_report(uuid,text,uuid,text) to service_role;

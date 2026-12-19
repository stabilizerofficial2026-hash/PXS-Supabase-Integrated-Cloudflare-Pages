create or replace function public.pxs_resolve_community_report(
  p_actor_id uuid,
  p_report_id uuid,
  p_status text
)
returns table(report_id uuid, status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report public.community_reports%rowtype;
begin
  if p_actor_id is null or not exists (
    select 1 from public.admin_roles
    where user_id = p_actor_id and role in ('owner','admin')
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_report_id is null or p_status not in ('reviewed','dismissed') then
    raise exception 'Invalid report resolution' using errcode = '22023';
  end if;

  select * into v_report
  from public.community_reports
  where id = p_report_id
  for update;

  if not found or v_report.status <> 'open' then
    raise exception 'Report not found or already resolved' using errcode = 'P0002';
  end if;

  update public.community_reports
  set status = p_status,
      reviewed_by = p_actor_id,
      reviewed_at = now()
  where id = p_report_id;

  insert into public.admin_audit_log(
    actor_id, action, target_type, target_id, reason, old_values, new_values
  ) values (
    p_actor_id,
    'community_report_' || p_status,
    'community_report',
    p_report_id,
    'Community report review',
    jsonb_build_object('status', v_report.status),
    jsonb_build_object('status', p_status)
  );

  return query select p_report_id, p_status;
end;
$$;

revoke all on function public.pxs_resolve_community_report(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.pxs_resolve_community_report(uuid, uuid, text) to service_role;
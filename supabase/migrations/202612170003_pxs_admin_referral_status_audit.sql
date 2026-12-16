create or replace function public.pxs_admin_set_referral_status(
  p_actor_id uuid,
  p_referral_id uuid,
  p_status text,
  p_reason text default null
)
returns table (
  id uuid,
  inviter_id uuid,
  invitee_id uuid,
  status text,
  qualified_at timestamptz,
  created_at timestamptz,
  changed boolean
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ref public.referrals%rowtype;
begin
  if p_actor_id is null or not exists (
    select 1 from public.admin_roles ar
    where ar.user_id = p_actor_id and ar.role in ('owner', 'admin')
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_status not in ('qualified', 'rejected') then
    raise exception 'Invalid referral status' using errcode = '22023';
  end if;
  if p_status = 'rejected' and (p_reason is null or length(btrim(p_reason)) < 5 or length(btrim(p_reason)) > 500) then
    raise exception 'A rejection reason of 5 to 500 characters is required' using errcode = '22023';
  end if;

  select * into v_ref
  from public.referrals
  where referrals.id = p_referral_id
  for update;

  if not found then
    raise exception 'Referral not found' using errcode = 'P0002';
  end if;

  if v_ref.status = p_status then
    return query select v_ref.id, v_ref.inviter_id, v_ref.invitee_id, v_ref.status, v_ref.qualified_at, v_ref.created_at, false;
    return;
  end if;

  if v_ref.status <> 'registered' then
    raise exception 'Only registered referrals can change status' using errcode = '55000';
  end if;

  update public.referrals
  set status = p_status,
      qualified_at = case when p_status = 'qualified' then now() else null end
  where referrals.id = p_referral_id
  returning * into v_ref;

  insert into public.admin_audit_log (
    actor_id, action, target_type, target_id, reason, old_values, new_values
  ) values (
    p_actor_id,
    case when p_status = 'qualified' then 'referral_qualified' else 'referral_rejected' end,
    'referral',
    p_referral_id,
    coalesce(nullif(btrim(p_reason), ''), 'Manually qualified by authorized administrator'),
    jsonb_build_object('status', 'registered'),
    jsonb_build_object('status', p_status, 'credits_issued', 0, 'token_issued', false)
  );

  return query select v_ref.id, v_ref.inviter_id, v_ref.invitee_id, v_ref.status, v_ref.qualified_at, v_ref.created_at, true;
end;
$$;

revoke all on function public.pxs_admin_set_referral_status(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.pxs_admin_set_referral_status(uuid, uuid, text, text) to service_role;

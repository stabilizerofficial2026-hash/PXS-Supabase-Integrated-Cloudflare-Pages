-- Task submission recovery: rejected manual feedback may be revised and resubmitted.
-- The production function was applied under migration pxs_task_feedback_resubmission.
create or replace function public.pxs_submit_task(p_user_id uuid,p_task_code text,p_response text)
returns table(submission_id uuid,submission_status text,credits_awarded numeric,credit_status text)
language plpgsql set search_path=pg_catalog,public as $$
declare
 v_task public.earning_tasks%rowtype;
 v_submission public.task_submissions%rowtype;
 v_policy public.reward_policies%rowtype;
 v_today numeric(30,8):=0;
 v_earned numeric(30,8):=0;
 v_start timestamptz;
 v_end timestamptz;
begin
 if p_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_task_code is null or p_task_code !~ '^[a-z0-9_]{3,48}$' then raise exception 'Invalid task code' using errcode='22023'; end if;
 if p_response is null or char_length(trim(p_response))<1 or char_length(p_response)>1000 then raise exception 'A task response between 1 and 1000 characters is required' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 select * into v_task from public.earning_tasks where task_code=p_task_code and is_active=true;
 if not found then raise exception 'Task is not available' using errcode='P0002'; end if;
 if v_task.task_type='quiz' then
  if encode(digest(lower(trim(p_response)),'sha256'),'hex')<>v_task.answer_hash then
   raise exception 'Incorrect answer. Review the task information and try again.' using errcode='22023';
  end if;
 elsif char_length(trim(p_response))<10 then
  raise exception 'Please provide at least 10 characters of useful feedback.' using errcode='22023';
 end if;
 select * into v_submission from public.task_submissions where user_id=p_user_id and task_id=v_task.id for update;
 if found then
  if v_task.task_type='manual' and v_submission.status='rejected' then
   update public.task_submissions set response=trim(p_response),status='submitted',credits_awarded=0,
    review_note=null,submitted_at=now(),reviewed_at=null,reviewed_by=null
    where id=v_submission.id returning * into v_submission;
   return query select v_submission.id,v_submission.status,v_submission.credits_awarded,'resubmitted_for_review'::text;
   return;
  end if;
  return query select v_submission.id,v_submission.status,v_submission.credits_awarded,
   case when v_submission.credits_awarded>0 then 'credited' else 'already_recorded_no_credit' end;
  return;
 end if;
 insert into public.task_submissions(user_id,task_id,response,status,reviewed_at)
 values(p_user_id,v_task.id,trim(p_response),case when v_task.task_type='quiz' then 'approved' else 'submitted' end,
 case when v_task.task_type='quiz' then now() else null end)
 on conflict(user_id,task_id) do nothing returning * into v_submission;
 if v_submission.id is null then
  select * into v_submission from public.task_submissions where user_id=p_user_id and task_id=v_task.id;
  return query select v_submission.id,v_submission.status,v_submission.credits_awarded,
   case when v_submission.credits_awarded>0 then 'credited' else 'already_recorded_no_credit' end;
  return;
 end if;
 if v_task.task_type='quiz' then
  select * into v_policy from public.reward_policies where id=1;
  if coalesce(v_policy.enabled,false) and v_task.reward_credits>0 then
   v_start:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
   v_end:=v_start+interval '1 day';
   select coalesce(sum(amount),0) into v_today from public.reward_ledger
    where user_id=p_user_id and asset_type='PXS_CREDIT' and status='confirmed' and created_at>=v_start and created_at<v_end;
   v_earned:=least(v_task.reward_credits,greatest(0,v_policy.max_daily_credits-v_today));
   if v_earned>0 then
    insert into public.reward_ledger(user_id,category,asset_type,amount,status,reference_type,reference_id,description,metadata)
    values(p_user_id,'task','PXS_CREDIT',v_earned,'confirmed','task_submission',v_submission.id,
     'Server-verified PXS task completion; off-chain credit only',jsonb_build_object('task_code',v_task.task_code))
    on conflict(category,reference_type,reference_id) do nothing;
    update public.task_submissions set credits_awarded=v_earned where id=v_submission.id;
   end if;
  end if;
 end if;
 return query select v_submission.id,v_submission.status,v_earned,
  case when v_earned>0 then 'credited' else 'policy_disabled_or_task_unfunded' end;
end; $$;
revoke all on function public.pxs_submit_task(uuid,text,text) from public,anon,authenticated;
grant execute on function public.pxs_submit_task(uuid,text,text) to service_role;

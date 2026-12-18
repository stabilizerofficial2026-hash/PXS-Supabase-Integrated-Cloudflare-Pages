-- PXS Tasks & Earn Center. Applied to the rewards engine on 2026-12-18.
-- Credits are zero-valued by default and cannot be issued while reward_policies.enabled=false.
alter table public.reward_ledger drop constraint if exists reward_ledger_category_check;
alter table public.reward_ledger add constraint reward_ledger_category_check
  check (category = any (array['daily_base','participation','referral','task','admin_adjustment','token_distribution']::text[]));

create table if not exists public.earning_tasks (
  id uuid primary key default gen_random_uuid(),
  task_code text not null unique check (task_code ~ '^[a-z0-9_]{3,48}$'),
  title text not null,
  description text not null,
  task_type text not null check (task_type in ('quiz','manual')),
  instructions text not null,
  quiz_question text,
  answer_hash text,
  reward_credits numeric(30,8) not null default 0 check (reward_credits >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint earning_tasks_quiz_fields_check check (
    (task_type='quiz' and quiz_question is not null and answer_hash is not null and answer_hash ~ '^[0-9a-f]{64}$')
    or (task_type='manual' and quiz_question is null and answer_hash is null)
  )
);

create table if not exists public.task_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  task_id uuid not null references public.earning_tasks(id) on delete restrict,
  response text not null check (char_length(response) between 1 and 1000),
  status text not null default 'submitted' check (status in ('submitted','approved','rejected')),
  credits_awarded numeric(30,8) not null default 0 check (credits_awarded >= 0),
  review_note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  unique (user_id,task_id)
);
create index if not exists task_submissions_status_submitted_idx on public.task_submissions(status,submitted_at desc);
create index if not exists task_submissions_user_submitted_idx on public.task_submissions(user_id,submitted_at desc);
create index if not exists task_submissions_task_id_idx on public.task_submissions(task_id);
create index if not exists task_submissions_reviewed_by_idx on public.task_submissions(reviewed_by);

alter table public.earning_tasks enable row level security;
alter table public.task_submissions enable row level security;
revoke all on public.earning_tasks from public,anon,authenticated;
revoke all on public.task_submissions from public,anon,authenticated;
grant select,insert,update,delete on public.earning_tasks to service_role;
grant select,insert,update,delete on public.task_submissions to service_role;

insert into public.earning_tasks(task_code,title,description,task_type,instructions,quiz_question,answer_hash,reward_credits,is_active)
values
 ('pxs_basics_quiz','PXS Basics Knowledge Check','Read the PXS participation and rewards information, then answer one question.','quiz',
  'Answer the question using the PXS dashboard explanation. The answer is checked by the server. One attempt is recorded per account.',
  'Are PXS_CREDIT participation balances currently transferable ERC-20 PXS tokens?',encode(digest('no','sha256'),'hex'),0,true),
 ('community_feedback','Share Product Feedback','Send a useful suggestion or report a reproducible issue to help improve PXS.','manual',
  'Submit a clear description of your feedback. An administrator will review it. Do not include passwords, private keys, or sensitive personal data.',
  null,null,0,true)
on conflict(task_code) do update set title=excluded.title,description=excluded.description,task_type=excluded.task_type,
 instructions=excluded.instructions,quiz_question=excluded.quiz_question,answer_hash=excluded.answer_hash,
 is_active=excluded.is_active,updated_at=now();

create or replace function public.pxs_submit_task(p_user_id uuid,p_task_code text,p_response text)
returns table(submission_id uuid,submission_status text,credits_awarded numeric,credit_status text)
language plpgsql set search_path=pg_catalog,public as $$
declare v_task public.earning_tasks%rowtype; v_submission public.task_submissions%rowtype;
 v_policy public.reward_policies%rowtype; v_today numeric(30,8):=0; v_earned numeric(30,8):=0;
 v_start timestamptz; v_end timestamptz;
begin
 if p_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_task_code is null or p_task_code !~ '^[a-z0-9_]{3,48}$' then raise exception 'Invalid task code' using errcode='22023'; end if;
 if p_response is null or char_length(trim(p_response))<1 or char_length(p_response)>1000 then raise exception 'A task response between 1 and 1000 characters is required' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 select * into v_task from public.earning_tasks where task_code=p_task_code and is_active=true;
 if not found then raise exception 'Task is not available' using errcode='P0002'; end if;
 if v_task.task_type='quiz' then
  if encode(digest(lower(trim(p_response)),'sha256'),'hex')<>v_task.answer_hash then raise exception 'Incorrect answer. Review the task information and try again.' using errcode='22023'; end if;
 elsif char_length(trim(p_response))<10 then raise exception 'Please provide at least 10 characters of useful feedback.' using errcode='22023';
 end if;
 insert into public.task_submissions(user_id,task_id,response,status,reviewed_at)
 values(p_user_id,v_task.id,trim(p_response),case when v_task.task_type='quiz' then 'approved' else 'submitted' end,
 case when v_task.task_type='quiz' then now() else null end)
 on conflict(user_id,task_id) do nothing returning * into v_submission;
 if v_submission.id is null then
  select * into v_submission from public.task_submissions where user_id=p_user_id and task_id=v_task.id;
  return query select v_submission.id,v_submission.status,v_submission.credits_awarded,
   case when v_submission.credits_awarded>0 then 'credited' else 'already_recorded_no_credit' end; return;
 end if;
 if v_task.task_type='quiz' then
  select * into v_policy from public.reward_policies where id=1;
  if coalesce(v_policy.enabled,false) and v_task.reward_credits>0 then
   v_start:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'; v_end:=v_start+interval '1 day';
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

create or replace function public.pxs_review_task_submission(p_actor_id uuid,p_submission_id uuid,p_status text,p_note text default null)
returns table(submission_id uuid,submission_status text,credits_awarded numeric,changed boolean)
language plpgsql set search_path=pg_catalog,public as $$
declare v_submission public.task_submissions%rowtype; v_task public.earning_tasks%rowtype;
 v_policy public.reward_policies%rowtype; v_today numeric(30,8):=0; v_earned numeric(30,8):=0;
 v_start timestamptz; v_end timestamptz;
begin
 if p_actor_id is null or not exists(select 1 from public.admin_roles where user_id=p_actor_id and role in ('owner','admin')) then
  raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_status not in ('approved','rejected') then raise exception 'Invalid task review status' using errcode='22023'; end if;
 if p_note is not null and char_length(p_note)>500 then raise exception 'Review note is too long' using errcode='22023'; end if;
 select * into v_submission from public.task_submissions where id=p_submission_id for update;
 if not found then raise exception 'Task submission not found' using errcode='P0002'; end if;
 if v_submission.status<>'submitted' then return query select v_submission.id,v_submission.status,v_submission.credits_awarded,false; return; end if;
 select * into v_task from public.earning_tasks where id=v_submission.task_id;
 if p_status='approved' then
  select * into v_policy from public.reward_policies where id=1 for share;
  if coalesce(v_policy.enabled,false) and v_task.reward_credits>0 then
   perform pg_advisory_xact_lock(hashtextextended(v_submission.user_id::text,0));
   v_start:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'; v_end:=v_start+interval '1 day';
   select coalesce(sum(amount),0) into v_today from public.reward_ledger
    where user_id=v_submission.user_id and asset_type='PXS_CREDIT' and status='confirmed' and created_at>=v_start and created_at<v_end;
   v_earned:=least(v_task.reward_credits,greatest(0,v_policy.max_daily_credits-v_today));
  end if;
 end if;
 update public.task_submissions set status=p_status,review_note=nullif(trim(p_note),''),reviewed_at=now(),reviewed_by=p_actor_id,credits_awarded=v_earned
  where id=v_submission.id;
 if v_earned>0 then
  insert into public.reward_ledger(user_id,category,asset_type,amount,status,reference_type,reference_id,description,metadata)
  values(v_submission.user_id,'task','PXS_CREDIT',v_earned,'confirmed','task_submission',v_submission.id,
   'Admin-approved PXS task completion; off-chain credit only',jsonb_build_object('task_code',v_task.task_code,'reviewed_by',p_actor_id))
  on conflict(category,reference_type,reference_id) do nothing;
 end if;
 insert into public.admin_audit_log(actor_id,action,target_type,target_id,reason,old_values,new_values)
 values(p_actor_id,'task_submission_'||p_status,'task_submission',v_submission.id,nullif(trim(p_note),''),
  jsonb_build_object('status',v_submission.status),jsonb_build_object('status',p_status,'credits_awarded',v_earned));
 return query select v_submission.id,p_status,v_earned,true;
end; $$;

revoke all on function public.pxs_submit_task(uuid,text,text) from public,anon,authenticated;
revoke all on function public.pxs_review_task_submission(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.pxs_submit_task(uuid,text,text) to service_role;
grant execute on function public.pxs_review_task_submission(uuid,uuid,text,text) to service_role;

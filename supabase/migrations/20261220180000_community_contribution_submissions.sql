-- Member contribution submissions: private, review-only records.
create table if not exists public.community_contribution_submissions (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references public.profiles(id) on delete cascade,
 category text not null check (category in ('research','documentation','translation','education','testing','community_support')),
 title text not null check (char_length(btrim(title)) between 8 and 120),
 contribution_summary text not null check (char_length(btrim(contribution_summary)) between 20 and 1500),
 evidence_url text null check (evidence_url is null or (char_length(evidence_url)<=500 and evidence_url ~* '^https://')),
 status text not null default 'pending' check (status in ('pending','approved','declined')),
 review_note text null check (review_note is null or char_length(review_note)<=500),
 reviewed_by uuid null,
 reviewed_at timestamptz null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists community_contribution_submissions_member_created_idx on public.community_contribution_submissions(member_id,created_at desc);
create index if not exists community_contribution_submissions_status_created_idx on public.community_contribution_submissions(status,created_at desc);
alter table public.community_contribution_submissions enable row level security;
revoke all on public.community_contribution_submissions from anon, authenticated;
grant all on public.community_contribution_submissions to service_role;

-- Add dedicated rate-limit actions without changing existing limits.
CREATE OR REPLACE FUNCTION public.pxs_consume_api_rate_limit(p_user_id uuid, p_action text, p_window_seconds integer, p_limit integer)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'private'
AS $function$
declare v_count integer;
begin
 if p_user_id is null or p_action is null or p_action not in (
  'dashboard','start','complete','cancel','claim_daily','tasks_list','task_submit','wallet_challenge','wallet_verify','wallet_status','admin_overview','admin_list_referrals','admin_qualify_referral','admin_reject_referral','admin_list_task_submissions','admin_review_task_submission','demo_claim_daily',
  'community_feed','community_create_post','community_create_comment','community_toggle_like','community_toggle_comment_like','community_report_content','community_delete_own_post','community_delete_own_comment','community_admin_reports','community_admin_moderate_content','community_admin_resolve_report',
  'community_polls','community_cast_poll_vote','community_admin_create_poll','community_admin_close_poll',
  'community_recognitions','community_admin_publish_recognition','community_admin_hide_recognition',
  'community_submit_contribution','community_my_contributions','community_admin_contribution_submissions','community_admin_review_contribution'
 ) or p_window_seconds is null or p_window_seconds < 10 or p_window_seconds > 3600 or p_limit is null or p_limit < 1 or p_limit > 1000 then
  raise exception 'Invalid rate limit parameters';
 end if;
 insert into private.pxs_api_rate_limits as current_limit(user_id,action,window_started_at,request_count)
 values(p_user_id,p_action,clock_timestamp(),1)
 on conflict(user_id,action) do update
 set request_count=case when current_limit.window_started_at <= clock_timestamp()-make_interval(secs=>p_window_seconds) then 1 else current_limit.request_count+1 end,
     window_started_at=case when current_limit.window_started_at <= clock_timestamp()-make_interval(secs=>p_window_seconds) then clock_timestamp() else current_limit.window_started_at end
 returning request_count into v_count;
 return v_count <= p_limit;
end;
$function$;

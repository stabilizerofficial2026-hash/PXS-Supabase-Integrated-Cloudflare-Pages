-- Keep the server-only rate limiter aligned with the actions implemented by pxs-rewards-api.
-- These three actions were previously rejected by the SQL allowlist and returned 503.
CREATE OR REPLACE FUNCTION public.pxs_consume_api_rate_limit(
  p_user_id uuid,
  p_action text,
  p_window_seconds integer,
  p_limit integer
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'private'
AS $function$
DECLARE
  v_count integer;
BEGIN
  IF p_user_id IS NULL OR p_action IS NULL OR p_action NOT IN (
    'dashboard','sync_profile','start','complete','cancel','claim_daily',
    'tasks_list','task_submit','wallet_challenge','wallet_verify','wallet_status',
    'admin_overview','admin_list_referrals','admin_qualify_referral','admin_reject_referral',
    'admin_list_task_submissions','admin_review_task_submission','admin_list_members',
    'admin_set_member_badge','demo_claim_daily',
    'community_feed','community_create_post','community_create_comment',
    'community_toggle_like','community_toggle_comment_like','community_report_content',
    'community_delete_own_post','community_delete_own_comment','community_admin_reports',
    'community_admin_moderate_content','community_admin_resolve_report',
    'community_polls','community_cast_poll_vote','community_admin_create_poll',
    'community_admin_close_poll','community_recognitions','community_admin_publish_recognition',
    'community_admin_hide_recognition','community_submit_contribution',
    'community_my_contributions','community_admin_contribution_submissions',
    'community_admin_review_contribution'
  )
  OR p_window_seconds IS NULL OR p_window_seconds < 10 OR p_window_seconds > 3600
  OR p_limit IS NULL OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'Invalid rate limit parameters';
  END IF;
  INSERT INTO private.pxs_api_rate_limits AS current_limit
    (user_id, action, window_started_at, request_count)
  VALUES (p_user_id, p_action, clock_timestamp(), 1)
  ON CONFLICT (user_id, action) DO UPDATE
    SET request_count = CASE
          WHEN current_limit.window_started_at <= clock_timestamp() - make_interval(secs => p_window_seconds) THEN 1
          ELSE current_limit.request_count + 1
        END,
        window_started_at = CASE
          WHEN current_limit.window_started_at <= clock_timestamp() - make_interval(secs => p_window_seconds) THEN clock_timestamp()
          ELSE current_limit.window_started_at
        END
  RETURNING request_count INTO v_count;
  RETURN v_count <= p_limit;
END;
$function$;
REVOKE ALL ON FUNCTION public.pxs_consume_api_rate_limit(uuid,text,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pxs_consume_api_rate_limit(uuid,text,integer,integer) TO service_role;

-- Restrict legacy direct admin RPC entry points to the service role.
-- Current admin actions are handled by pxs-rewards-api, which independently
-- validates the caller against public.admin_roles before using service_role.
-- Keep private.is_px_admin() executable by authenticated because RLS read
-- policies use it to determine whether an authenticated user is an admin.

revoke execute on function public.admin_adjust_px_credits(uuid, numeric, text) from authenticated;
revoke execute on function public.admin_qualify_px_referral(uuid, text) from authenticated;
revoke execute on function public.admin_reject_px_referral(uuid, text) from authenticated;
revoke execute on function public.admin_update_px_reward_policy(boolean, numeric, numeric, numeric, numeric, integer, integer, text) from authenticated;

revoke execute on function private.admin_adjust_px_credits(uuid, numeric, text) from authenticated;
revoke execute on function private.admin_qualify_px_referral(uuid, text) from authenticated;
revoke execute on function private.admin_reject_px_referral(uuid, text) from authenticated;
revoke execute on function private.admin_update_px_reward_policy(boolean, numeric, numeric, numeric, numeric, integer, integer, text) from authenticated;

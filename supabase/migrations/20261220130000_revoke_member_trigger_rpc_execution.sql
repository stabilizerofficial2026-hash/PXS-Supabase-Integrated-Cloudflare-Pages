-- Trigger-only SECURITY DEFINER functions must not be callable through PostgREST RPC.
-- PostgreSQL triggers continue to invoke these functions as configured by their owning triggers.
revoke all on function public.pxs_create_member_profile() from public, anon, authenticated;
revoke all on function public.pxs_limit_member_avatar_upload() from public, anon, authenticated;
revoke all on function public.pxs_member_profile_guard() from public, anon, authenticated;
revoke all on function public.pxs_record_member_avatar_upload() from public, anon, authenticated;

-- This is the intentional member-facing RPC. It verifies auth.uid() and only updates that member's row.
revoke all on function public.pxs_update_my_member_profile(text,text) from public, anon;
grant execute on function public.pxs_update_my_member_profile(text,text) to authenticated;

-- This is a trigger-only SECURITY DEFINER function, not a public RPC.
-- Trigger execution remains intact; direct PostgREST invocation is removed.
revoke all on function public.pxs_sync_profile_public_identity() from public, anon, authenticated;

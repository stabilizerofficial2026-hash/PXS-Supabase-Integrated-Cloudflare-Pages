-- Make member profile editing least-privilege and SECURITY INVOKER.
-- Members can update only nickname/country columns on their own row.
drop policy if exists "Members can update own public profile" on public.member_profiles;
create policy "Members can update own public profile"
on public.member_profiles
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

grant update (nickname, country) on public.member_profiles to authenticated;
alter function public.pxs_update_my_member_profile(text,text) security invoker;
revoke all on function public.pxs_update_my_member_profile(text,text) from public, anon;
grant execute on function public.pxs_update_my_member_profile(text,text) to authenticated;

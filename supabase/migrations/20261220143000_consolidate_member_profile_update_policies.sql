-- Consolidate overlapping member_profiles UPDATE policies without changing authorization.
-- Members may update their own profile; owners/admins may update profiles for moderation.
drop policy if exists "Authorized admins can update member badges" on public.member_profiles;
drop policy if exists "Members can update own public profile" on public.member_profiles;

create policy "Members and admins can update permitted profiles"
on public.member_profiles
for update
to authenticated
using (
  (select auth.uid()) = id
  or exists (
    select 1
    from public.member_admin_roles r
    where r.user_id = (select auth.uid())
      and r.role in ('owner', 'admin')
  )
)
with check (
  (select auth.uid()) = id
  or exists (
    select 1
    from public.member_admin_roles r
    where r.user_id = (select auth.uid())
      and r.role in ('owner', 'admin')
  )
);

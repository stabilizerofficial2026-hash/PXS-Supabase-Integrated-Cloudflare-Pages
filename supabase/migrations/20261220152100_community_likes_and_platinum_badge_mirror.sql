-- Likes are managed through the authenticated community API only.
alter table public.profiles drop constraint if exists profiles_badge_name_check;
alter table public.profiles add constraint profiles_badge_name_check
  check (badge_name is null or badge_name = any(array['Copper','Bronze','Silver','Gold','Diamond','Platinum']));

create table if not exists public.community_post_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id,user_id)
);
create index if not exists community_post_likes_user_idx
  on public.community_post_likes(user_id,post_id);
alter table public.community_post_likes enable row level security;
revoke all on table public.community_post_likes from anon,authenticated;
grant all on table public.community_post_likes to service_role;

update public.profiles
set nickname='jacob_founder',display_name='Jacob (Founder)',badge_name='Platinum'
where id='d8c521e4-ec40-4af4-96a6-1dff472ade6d';

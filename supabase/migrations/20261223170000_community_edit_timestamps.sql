-- Members can edit their own posts and replies; the app shows an "Edited" label from edited_at.
alter table public.community_posts add column if not exists edited_at timestamptz;
alter table public.community_comments add column if not exists edited_at timestamptz;

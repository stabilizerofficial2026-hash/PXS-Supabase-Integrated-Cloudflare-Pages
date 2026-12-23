-- Admin image posts with captions, and one pinned post at a time.
-- Images live in a public read-only bucket. Writes go through pxs-community-media,
-- which checks owner/admin status before writing with the service role.
alter table public.community_posts add column if not exists image_path text;
alter table public.community_posts add column if not exists image_caption text
  check (image_caption is null or char_length(image_caption) <= 280);
alter table public.community_posts add column if not exists is_pinned boolean not null default false;

create or replace function private.community_single_pin()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.is_pinned and (tg_op = 'INSERT' or not coalesce(old.is_pinned, false)) then
    update public.community_posts set is_pinned = false where is_pinned and id <> new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists community_single_pin on public.community_posts;
create trigger community_single_pin
  before insert or update of is_pinned on public.community_posts
  for each row execute function private.community_single_pin();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-media', 'community-media', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

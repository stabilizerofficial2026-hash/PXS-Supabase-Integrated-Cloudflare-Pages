-- Admin posts can attach an image or a video. Videos can be up to 50 MB and upload
-- directly to storage through a short-lived upload link issued by pxs-community-media.
alter table public.community_posts add column if not exists media_type text
  check (media_type in ('image','video'));
update public.community_posts set media_type = 'image' where image_path is not null and media_type is null;

update storage.buckets set
  file_size_limit = 52428800,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','video/mp4','video/webm']
where id = 'community-media';

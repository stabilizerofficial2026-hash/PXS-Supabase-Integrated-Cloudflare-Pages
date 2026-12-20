-- PXS member identity schema for Supabase project Pxs-Users (Auth Project A).
-- Public profile excludes email. Existing auth UUIDs and rewards records are preserved.
create table if not exists public.member_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  country text,
  uid_number text not null unique default ('PXS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  badge_name text not null default 'Copper' check (badge_name in ('Copper','Bronze','Silver','Gold','Diamond')),
  avatar_url text,
  avatar_upload_count smallint not null default 0 check (avatar_upload_count between 0 and 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint member_profiles_nickname_format check (nickname ~ '^[a-zA-Z0-9_]{3,24}$')
);
create unique index if not exists member_profiles_nickname_lower_uidx on public.member_profiles(lower(nickname));
alter table public.member_profiles enable row level security;
drop policy if exists "Public member profiles are readable" on public.member_profiles;
create policy "Public member profiles are readable" on public.member_profiles for select to authenticated using (true);
revoke insert,update,delete on public.member_profiles from anon,authenticated;
grant select on public.member_profiles to authenticated;

create or replace function public.pxs_member_profile_guard()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and current_setting('pxs.avatar_update',true) is distinct from 'on' then
    if new.id is distinct from old.id or new.uid_number is distinct from old.uid_number
       or new.badge_name is distinct from old.badge_name or new.avatar_url is distinct from old.avatar_url
       or new.avatar_upload_count is distinct from old.avatar_upload_count then
      raise exception 'Protected profile fields cannot be changed by members';
    end if;
  end if;
  new.updated_at:=now();
  return new;
end $$;
drop trigger if exists pxs_member_profile_guard on public.member_profiles;
create trigger pxs_member_profile_guard before update on public.member_profiles
for each row execute function public.pxs_member_profile_guard();

create or replace function public.pxs_create_member_profile()
returns trigger language plpgsql security definer set search_path=public as $$
declare base_name text; chosen_name text;
begin
  base_name:=lower(regexp_replace(coalesce(new.raw_user_meta_data->>'nickname',new.raw_user_meta_data->>'display_name',new.raw_user_meta_data->>'full_name',split_part(coalesce(new.email,'pxs_member'),'@',1),'pxs_member'),'[^a-zA-Z0-9]+','_','g'));
  base_name:=trim(both '_' from base_name);
  if length(base_name)<3 then base_name:='pxs_member'; end if;
  base_name:=left(base_name,24);
  chosen_name:=base_name;
  if exists(select 1 from public.member_profiles p where lower(p.nickname)=lower(chosen_name)) then
    chosen_name:=left(base_name,19)||'_'||substr(replace(new.id::text,'-',''),1,4);
  end if;
  insert into public.member_profiles(id,nickname) values(new.id,chosen_name) on conflict(id) do nothing;
  return new;
end $$;
drop trigger if exists pxs_auth_user_member_profile on auth.users;
create trigger pxs_auth_user_member_profile after insert on auth.users
for each row execute function public.pxs_create_member_profile();

do $$
declare u record; base_name text; chosen_name text;
begin
  for u in select au.id,au.raw_user_meta_data,au.email from auth.users au
    left join public.member_profiles mp on mp.id=au.id where mp.id is null order by au.created_at,au.id
  loop
    base_name:=lower(regexp_replace(coalesce(u.raw_user_meta_data->>'nickname',u.raw_user_meta_data->>'display_name',u.raw_user_meta_data->>'full_name',split_part(coalesce(u.email,'pxs_member'),'@',1),'pxs_member'),'[^a-zA-Z0-9]+','_','g'));
    base_name:=trim(both '_' from base_name);
    if length(base_name)<3 then base_name:='pxs_member'; end if;
    base_name:=left(base_name,24);
    chosen_name:=base_name;
    if exists(select 1 from public.member_profiles p where lower(p.nickname)=lower(chosen_name)) then
      chosen_name:=left(base_name,19)||'_'||substr(replace(u.id::text,'-',''),1,4);
    end if;
    insert into public.member_profiles(id,nickname) values(u.id,chosen_name) on conflict(id) do nothing;
  end loop;
end $$;

create or replace function public.pxs_update_my_member_profile(p_nickname text,p_country text default null)
returns public.member_profiles language plpgsql security definer set search_path=public as $$
declare result public.member_profiles;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_nickname is null or p_nickname !~ '^[a-zA-Z0-9_]{3,24}$' then
    raise exception 'Nickname must be 3-24 characters using letters, numbers or underscores';
  end if;
  if p_country is not null and length(trim(p_country))>56 then raise exception 'Country is too long'; end if;
  update public.member_profiles set nickname=trim(p_nickname),country=nullif(trim(p_country),'')
    where id=auth.uid() returning * into result;
  if not found then raise exception 'Member profile not found'; end if;
  return result;
end $$;
revoke all on function public.pxs_update_my_member_profile(text,text) from public,anon;
grant execute on function public.pxs_update_my_member_profile(text,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('member-avatars','member-avatars',true,2097152,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=2097152,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

create or replace function public.pxs_limit_member_avatar_upload()
returns trigger language plpgsql security definer set search_path=public as $$
declare member_id uuid; uploads smallint;
begin
  if new.bucket_id<>'member-avatars' then return new; end if;
  if (storage.foldername(new.name))[1] is null then raise exception 'Avatar path must start with the member UID'; end if;
  member_id:=(storage.foldername(new.name))[1]::uuid;
  select avatar_upload_count into uploads from public.member_profiles where id=member_id for update;
  if not found then raise exception 'Member profile not found'; end if;
  if uploads>=2 then raise exception 'Profile image change limit reached'; end if;
  return new;
end $$;
drop trigger if exists pxs_avatar_upload_limit on storage.objects;
create trigger pxs_avatar_upload_limit before insert on storage.objects for each row execute function public.pxs_limit_member_avatar_upload();

create or replace function public.pxs_record_member_avatar_upload()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.bucket_id='member-avatars' then
    perform set_config('pxs.avatar_update','on',true);
    update public.member_profiles set
      avatar_url='https://erwampzcvcsmftfqjwyi.supabase.co/storage/v1/object/public/member-avatars/'||new.name,
      avatar_upload_count=avatar_upload_count+1,updated_at=now()
    where id=(storage.foldername(new.name))[1]::uuid;
  end if;
  return new;
end $$;
drop trigger if exists pxs_avatar_upload_record on storage.objects;
create trigger pxs_avatar_upload_record after insert on storage.objects for each row execute function public.pxs_record_member_avatar_upload();

drop policy if exists "Members upload their own limited avatars" on storage.objects;
create policy "Members upload their own limited avatars" on storage.objects for insert to authenticated
with check(bucket_id='member-avatars' and (storage.foldername(name))[1]=auth.uid()::text
  and exists(select 1 from public.member_profiles p where p.id=auth.uid() and p.avatar_upload_count<2));

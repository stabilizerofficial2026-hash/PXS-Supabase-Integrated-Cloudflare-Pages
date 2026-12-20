-- Canonical member display labels, reserved role-like nicknames, and founder badge.
alter table public.member_profiles add column if not exists display_name text not null default 'PXS Member';
update public.member_profiles set display_name=nickname where display_name='PXS Member' and nickname is not null;

alter table public.member_profiles drop constraint if exists member_profiles_badge_name_check;
alter table public.member_profiles add constraint member_profiles_badge_name_check
  check (badge_name = any (array['Copper','Bronze','Silver','Gold','Diamond','Platinum']));

create or replace function public.pxs_create_member_profile()
returns trigger language plpgsql security definer set search_path=public as $$
declare base_name text; chosen_name text;
begin
  base_name:=lower(regexp_replace(coalesce(new.raw_user_meta_data->>'nickname',new.raw_user_meta_data->>'display_name',new.raw_user_meta_data->>'full_name',split_part(coalesce(new.email,'pxs_member'),'@',1),'pxs_member'),'[^a-zA-Z0-9]+','_','g'));
  base_name:=trim(both '_' from base_name);
  if length(base_name)<3 then base_name:='pxs_member'; end if;
  base_name:=left(base_name,24);
  if base_name ~ '(^|_)(admin|owner|official)($|_)' then base_name:='pxs_member'; end if;
  chosen_name:=base_name;
  if exists(select 1 from public.member_profiles p where lower(p.nickname)=lower(chosen_name)) then
    chosen_name:=left(base_name,19)||'_'||substr(replace(new.id::text,'-',''),1,4);
  end if;
  insert into public.member_profiles(id,nickname,display_name)
  values(new.id,chosen_name,chosen_name) on conflict(id) do nothing;
  return new;
end; $$;

create or replace function public.pxs_member_profile_guard()
returns trigger language plpgsql set search_path=public as $$
begin
  if auth.uid() is not null and current_setting('pxs.avatar_update',true) is distinct from 'on' then
    if new.id is distinct from old.id or new.uid_number is distinct from old.uid_number
       or new.avatar_url is distinct from old.avatar_url
       or new.avatar_upload_count is distinct from old.avatar_upload_count then
      raise exception 'Protected profile fields cannot be changed by members';
    end if;
    if new.badge_name is distinct from old.badge_name and not exists(
      select 1 from public.member_admin_roles r where r.user_id=auth.uid() and r.role in ('owner','admin')
    ) then
      raise exception 'Only authorized administrators can change member badges';
    end if;
  end if;
  if new.nickname is distinct from old.nickname and new.display_name is not distinct from old.display_name then
    new.display_name:=new.nickname;
  end if;
  new.updated_at:=now();
  return new;
end; $$;

create or replace function public.pxs_update_my_member_profile(p_nickname text,p_country text default null)
returns public.member_profiles language plpgsql security invoker set search_path=public as $$
declare result public.member_profiles;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_nickname is null or p_nickname !~ '^[a-zA-Z0-9_]{3,24}$' then
    raise exception 'Nickname must be 3-24 characters using letters, numbers or underscores';
  end if;
  if lower(trim(p_nickname)) ~ '(^|_)(admin|owner|official)($|_)' then
    raise exception 'This nickname is reserved. Choose another member nickname.';
  end if;
  if p_country is not null and length(trim(p_country))>56 then raise exception 'Country is too long'; end if;
  update public.member_profiles set nickname=trim(p_nickname),country=nullif(trim(p_country),'')
    where id=auth.uid() returning * into result;
  if not found then raise exception 'Member profile not found'; end if;
  return result;
end; $$;

create or replace function public.pxs_admin_set_member_badge(p_member_id uuid,p_badge text,p_reason text)
returns table(member_id uuid,nickname text,badge_name text,updated_at timestamptz)
language plpgsql set search_path='' as $$
declare v_actor uuid:=auth.uid(); v_nickname text; v_updated_at timestamptz;
begin
  if v_actor is null or not exists(select 1 from public.member_admin_roles r where r.user_id=v_actor and r.role in ('owner','admin')) then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  if p_badge not in ('Copper','Bronze','Silver','Gold','Diamond','Platinum') then raise exception 'Invalid badge level' using errcode='22023'; end if;
  if p_reason is null or char_length(btrim(p_reason))<5 or char_length(btrim(p_reason))>500 then
    raise exception 'A reason of 5 to 500 characters is required' using errcode='22023';
  end if;
  select mp.nickname into v_nickname from public.member_profiles mp where mp.id=p_member_id for update;
  if not found then raise exception 'Member profile not found' using errcode='P0002'; end if;
  perform set_config('pxs.badge_reason',btrim(p_reason),true);
  update public.member_profiles mp set badge_name=p_badge where mp.id=p_member_id returning mp.updated_at into v_updated_at;
  return query select p_member_id,v_nickname,p_badge,v_updated_at;
end; $$;

-- Use the existing owner role for the protected badge change.
select set_config('request.jwt.claim.sub','d8c521e4-ec40-4af4-96a6-1dff472ade6d',true);
select * from public.pxs_admin_set_member_badge(
  'd8c521e4-ec40-4af4-96a6-1dff472ade6d','Platinum','Founder profile recognition'
);
update public.member_profiles
set nickname='jacob_founder',display_name='Jacob (Founder)'
where id='d8c521e4-ec40-4af4-96a6-1dff472ade6d';

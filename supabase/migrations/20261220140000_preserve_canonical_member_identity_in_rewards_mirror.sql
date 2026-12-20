-- Project B mirrors canonical public identity from Auth Project A.
-- Preserve caller-supplied nickname/UID values; generate fallbacks only when absent.
create or replace function public.pxs_sync_profile_public_identity()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
  base_name text;
begin
  if new.nickname is null then
    base_name:=lower(regexp_replace(coalesce(new.display_name,'pxs_member'),'[^a-zA-Z0-9]+','_','g'));
    base_name:=trim(both '_' from base_name);
    if length(base_name)<3 then base_name:='pxs_member'; end if;
    new.nickname:=left(base_name,17)||'_'||substr(replace(new.id::text,'-',''),1,6);
  end if;
  if new.uid_number is null then
    new.uid_number:='PXS-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  end if;
  if new.badge_name is null then new.badge_name:='Copper'; end if;
  return new;
end;
$$;

-- Trigger-only function: do not expose it as a PostgREST RPC.
revoke all on function public.pxs_sync_profile_public_identity() from public, anon, authenticated;

-- Recovered from the live migration history (rewards project, version 20261220041041).
-- Already applied to the live database. Kept here so the repo matches production.

alter table public.profiles
  add column if not exists nickname text,
  add column if not exists country text,
  add column if not exists uid_number text,
  add column if not exists badge_name text not null default 'Copper',
  add column if not exists avatar_url text;
update public.profiles
set nickname=coalesce(nullif(nickname,''), lower(regexp_replace(coalesce(display_name,'pxs_member'),'[^a-zA-Z0-9]+','_','g'))),
    uid_number=coalesce(uid_number,'PXS-'||upper(substr(replace(id::text,'-',''),1,12))),
    badge_name=coalesce(badge_name,'Copper');
with ranked as (
 select id,nickname,row_number() over(partition by lower(nickname) order by created_at,id) rn
 from public.profiles
)
update public.profiles p
set nickname=case when ranked.rn=1 then left(ranked.nickname,24)
                  else left(ranked.nickname,18)||'_'||substr(replace(p.id::text,'-',''),1,5) end
from ranked where ranked.id=p.id;
create unique index if not exists profiles_nickname_lower_uidx on public.profiles(lower(nickname));
create unique index if not exists profiles_uid_number_uidx on public.profiles(uid_number);
alter table public.profiles alter column nickname set not null;
alter table public.profiles alter column uid_number set not null;
alter table public.profiles add constraint profiles_badge_name_check
  check (badge_name in ('Copper','Bronze','Silver','Gold','Diamond'));

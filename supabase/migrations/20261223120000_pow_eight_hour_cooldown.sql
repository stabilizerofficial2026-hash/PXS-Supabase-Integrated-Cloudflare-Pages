-- One completed proof-of-work session per member every 8 hours.
-- Active sessions are still blocked; cancelled sessions do not start the cooldown.
-- The public wrapper public.start_px_participation() already delegates here.
create or replace function private.start_px_participation()
returns uuid language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session_id uuid;
  v_last_completed timestamptz;
begin
  if v_uid is null then raise exception using errcode = '28000', message = 'Authentication required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));
  if exists (select 1 from public.participation_sessions s where s.user_id = v_uid and s.status = 'active') then
    raise exception using errcode = '55000', message = 'An active participation session already exists';
  end if;
  select max(s.ended_at) into v_last_completed
    from public.participation_sessions s
    where s.user_id = v_uid and s.status = 'completed';
  if v_last_completed is not null and v_last_completed > now() - interval '8 hours' then
    raise exception using errcode = '55000',
      message = 'Next proof-of-work session available at ' || to_char((v_last_completed + interval '8 hours') at time zone 'Asia/Manila', 'Mon DD HH24:MI') || ' Manila time';
  end if;
  insert into public.participation_sessions (user_id) values (v_uid) returning id into v_session_id;
  return v_session_id;
end;
$$;

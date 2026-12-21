-- PXS member-only Job Fair applications (Pxs-Users / Auth Project A).
create table if not exists public.pxs_job_applications (
 id uuid primary key default gen_random_uuid(),
 reference_code text not null unique default ('PXS-JOB-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
 member_id uuid not null references auth.users(id) on delete cascade,
 member_uid_number text not null,
 role_track text not null, role_title text not null,
 work_mode text not null check(work_mode in ('On-site','Hybrid','Remote')),
 full_name text not null, email text not null, phone text not null, current_location text not null,
 linkedin_url text, cover_note text, resume_path text not null,
 attachments jsonb not null default '[]'::jsonb check(jsonb_typeof(attachments)='array'),
 status text not null default 'submitted' check(status in ('submitted','in_review','shortlisted','closed')),
 created_at timestamptz not null default now()
);
create index if not exists pxs_job_applications_member_created_idx on public.pxs_job_applications(member_id,created_at desc);
alter table public.pxs_job_applications enable row level security;
revoke all on public.pxs_job_applications from anon,authenticated;
grant select on public.pxs_job_applications to authenticated;
drop policy if exists "Members can view own PXS job applications" on public.pxs_job_applications;
create policy "Members can view own PXS job applications" on public.pxs_job_applications for select to authenticated using(member_id=(select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pxs-job-applications','pxs-job-applications',false,10485760,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/png','image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Members upload own job application files" on storage.objects;
create policy "Members upload own job application files" on storage.objects for insert to authenticated
with check(bucket_id='pxs-job-applications' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Members read own job application files" on storage.objects;
create policy "Members read own job application files" on storage.objects for select to authenticated
using(bucket_id='pxs-job-applications' and (storage.foldername(name))[1]=(select auth.uid())::text);

create or replace function public.pxs_submit_job_application(
 p_role_track text,p_role_title text,p_work_mode text,p_full_name text,p_phone text,
 p_current_location text,p_linkedin_url text,p_cover_note text,p_resume_path text,
 p_attachments jsonb default '[]'::jsonb
) returns table(application_id uuid,reference_code text,member_uid_number text)
language plpgsql security definer set search_path=public,auth,storage,pg_temp as $$
declare
 v_uid uuid:=auth.uid(); v_email text; v_member_uid text; v_id uuid; v_ref text; v_file jsonb;
begin
 if v_uid is null then raise exception 'Sign in with a PXS member account to apply'; end if;
 select u.email,mp.uid_number into v_email,v_member_uid from auth.users u join public.member_profiles mp on mp.id=u.id where u.id=v_uid;
 if v_member_uid is null then raise exception 'Verified PXS member profile not found'; end if;
 if coalesce(length(trim(p_role_track)),0)=0 or length(p_role_track)>100 or coalesce(length(trim(p_role_title)),0)=0 or length(p_role_title)>140 then raise exception 'Choose a valid PXS career track and role'; end if;
 if p_work_mode not in ('On-site','Hybrid','Remote') then raise exception 'Choose a valid work mode'; end if;
 if coalesce(length(trim(p_full_name)),0)<2 or length(p_full_name)>120 then raise exception 'Enter your full name'; end if;
 if coalesce(length(trim(p_phone)),0)<6 or length(p_phone)>40 then raise exception 'Enter a valid phone number'; end if;
 if coalesce(length(trim(p_current_location)),0)<2 or length(p_current_location)>120 then raise exception 'Enter your current location'; end if;
 if p_linkedin_url is not null and length(p_linkedin_url)>500 then raise exception 'Portfolio URL is too long'; end if;
 if p_cover_note is not null and length(p_cover_note)>4000 then raise exception 'Cover note is too long'; end if;
 if p_resume_path is null or left(p_resume_path,length(v_uid::text)+1)<>v_uid::text||'/' or not exists(select 1 from storage.objects o where o.bucket_id='pxs-job-applications' and o.name=p_resume_path) then raise exception 'Upload your CV/Resume to your private member folder'; end if;
 if jsonb_typeof(coalesce(p_attachments,'[]'::jsonb))<>'array' then raise exception 'Invalid supporting document list'; end if;
 for v_file in select value from jsonb_array_elements(coalesce(p_attachments,'[]'::jsonb)) loop
  if coalesce(v_file->>'path','')='' or left(v_file->>'path',length(v_uid::text)+1)<>v_uid::text||'/' or not exists(select 1 from storage.objects o where o.bucket_id='pxs-job-applications' and o.name=v_file->>'path') then raise exception 'Supporting files must be uploaded to your private member folder'; end if;
 end loop;
 insert into public.pxs_job_applications(member_id,member_uid_number,role_track,role_title,work_mode,full_name,email,phone,current_location,linkedin_url,cover_note,resume_path,attachments)
 values(v_uid,v_member_uid,trim(p_role_track),trim(p_role_title),p_work_mode,trim(p_full_name),v_email,trim(p_phone),trim(p_current_location),nullif(trim(p_linkedin_url),''),nullif(trim(p_cover_note),''),p_resume_path,coalesce(p_attachments,'[]'::jsonb))
 returning id,pxs_job_applications.reference_code into v_id,v_ref;
 return query select v_id,v_ref,v_member_uid;
end $$;
revoke all on function public.pxs_submit_job_application(text,text,text,text,text,text,text,text,text,jsonb) from public,anon;
grant execute on function public.pxs_submit_job_application(text,text,text,text,text,text,text,text,text,jsonb) to authenticated;

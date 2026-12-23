-- Light identity verification (KYC stage 1): members submit details, admins review.
-- Browser roles have no direct access; pxs-kyc performs all reads and writes.
create table if not exists public.kyc_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  full_legal_name text not null check (char_length(full_legal_name) between 2 and 120),
  date_of_birth date not null,
  nationality text not null check (char_length(nationality) between 2 and 80),
  country text not null check (char_length(country) between 2 and 80),
  address text not null check (char_length(address) between 5 and 300),
  id_type text not null check (id_type in ('passport','national_id','driver_license','other')),
  id_path text,
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 300)
);
create unique index if not exists kyc_one_open_per_member on public.kyc_submissions(user_id) where status in ('pending','approved');
create index if not exists kyc_status_created on public.kyc_submissions(status, created_at);
alter table public.kyc_submissions enable row level security;
revoke all on public.kyc_submissions from anon, authenticated;
grant select, insert, update on public.kyc_submissions to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kyc-documents', 'kyc-documents', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

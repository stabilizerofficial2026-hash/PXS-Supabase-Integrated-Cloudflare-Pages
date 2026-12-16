-- B-side administrative roles. Identity is verified by pxs-rewards-api against Supabase A.
create table if not exists public.admin_roles (
  user_id uuid primary key,
  role text not null check (role in ('owner', 'admin', 'support')),
  granted_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_roles enable row level security;
revoke all on table public.admin_roles from anon, authenticated;
grant select, insert, update, delete on table public.admin_roles to service_role;

insert into public.admin_roles (user_id, role, granted_by)
values ('d8c521e4-ec40-4af4-96a6-1dff472ade6d'::uuid, 'owner', 'd8c521e4-ec40-4af4-96a6-1dff472ade6d'::uuid)
on conflict (user_id) do update
set role = 'owner',
    granted_by = excluded.granted_by,
    updated_at = now();

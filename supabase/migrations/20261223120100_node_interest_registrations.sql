-- Records real member interest in running a node. It assigns no node and grants no reward.
create table if not exists public.node_interest_registrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.node_interest_registrations enable row level security;
drop policy if exists node_interest_select_own on public.node_interest_registrations;
create policy node_interest_select_own on public.node_interest_registrations
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists node_interest_insert_own on public.node_interest_registrations;
create policy node_interest_insert_own on public.node_interest_registrations
  for insert to authenticated with check (auth.uid() = user_id);
revoke all on public.node_interest_registrations from anon;
grant select, insert on public.node_interest_registrations to authenticated;

-- Recovered from the live migration history (users project, version 20261216080508).
-- Already applied to the live database. Kept here so the repo matches production.

create index if not exists admin_roles_created_by_idx on public.admin_roles (created_by);
create index if not exists profiles_referred_by_idx on public.profiles (referred_by);
create index if not exists referrals_qualified_by_idx on public.referrals (qualified_by);
create index if not exists referrals_rejected_by_idx on public.referrals (rejected_by);
create index if not exists reward_ledger_created_by_idx on public.reward_ledger (created_by);
create index if not exists reward_policies_updated_by_idx on public.reward_policies (updated_by);

-- Cover the two foreign keys flagged by the Supabase database linter.
-- These indexes improve referral profile lookups and node heartbeat joins.
create index if not exists profiles_referred_by_idx
  on public.profiles (referred_by);

create index if not exists node_heartbeats_node_id_idx
  on public.node_heartbeats (node_id);

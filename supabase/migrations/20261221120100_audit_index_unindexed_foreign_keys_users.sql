-- Project A (Pxs-Users, erwampzcvcsmftfqjwyi). Already applied to live 2026-12-21.
-- Covers foreign keys flagged by the Supabase database linter (unindexed_foreign_keys).
create index if not exists member_admin_audit_log_actor_id_idx on public.member_admin_audit_log (actor_id);
create index if not exists member_admin_audit_log_member_id_idx on public.member_admin_audit_log (member_id);
create index if not exists member_admin_roles_granted_by_idx on public.member_admin_roles (granted_by);

-- Project B (PXS-Rewards-Engine, marhvonpjcovnfhhvisk). Already applied to live 2026-12-21.
-- Covers foreign keys flagged by the Supabase database linter (unindexed_foreign_keys).
create index if not exists community_comment_likes_user_id_idx on public.community_comment_likes (user_id);
create index if not exists community_contributor_recognitions_recognized_by_idx on public.community_contributor_recognitions (recognized_by);
create index if not exists community_poll_votes_option_poll_fk_idx on public.community_poll_votes (option_id, poll_id);
create index if not exists community_poll_votes_user_id_idx on public.community_poll_votes (user_id);
create index if not exists community_polls_created_by_idx on public.community_polls (created_by);

# PXS Apps — Live Supabase Migration Inventory

Snapshot retrieved from the two connected Supabase projects on 2026-12-21.
This is an inventory of migration ledger entries, not a database backup and not a
replacement for the SQL source files in `supabase/migrations/`.

## Project A — Pxs-Users

Project ref: `erwampzcvcsmftfqjwyi`

| Version | Applied migration name |
|---|---|
| 20261216032551 | pxs_secure_hybrid_participation_core |
| 20261216032626 | pxs_private_rpc_implementations |
| 20261216080508 | add_missing_foreign_key_indexes |
| 20261217003630 | restrict_legacy_admin_rpcs |
| 20261219085923 | revoke_legacy_unverified_participation_completion |
| 20261220025848 | pxs_academy_member_progress |
| 20261220041030 | member_identity_and_limited_avatar |
| 20261220041039 | fix_member_avatar_public_url_trigger |
| 20261220041238 | allow_avatar_storage_trigger_profile_update |
| 20261220045055 | revoke_member_trigger_rpc_execution |
| 20261220050114 | make_member_profile_update_rpc_security_invoker |
| 20261220050924 | member_badge_admin_controls |
| 20261220051142 | harden_member_badge_admin_rls |
| 20261220051400 | enforce_admin_only_member_badge_changes |
| 20261220051425 | fix_badge_admin_rpc_column_privileges |
| 20261220072123 | member_display_name_reserved_nicknames_and_platinum_founder |
| 20261220132631 | consolidate_member_profile_update_policies |

## Project B — PXS-Rewards-Engine

Project ref: `marhvonpjcovnfhhvisk`

| Version | Applied migration name |
|---|---|
| 20261216083424 | pxs_rewards_engine_core |
| 20261216124944 | pxs_rewards_api_rate_limits |
| 20261216233343 | pxs_rewards_fk_indexes |
| 20261216235324 | pxs_b_admin_roles_owner |
| 20261216235505 | pxs_admin_referral_status_audit |
| 20261216235631 | pxs_admin_api_rate_limits |
| 20261217123306 | pxs_wallet_bindings |
| 20261218011838 | verified_pow_participation |
| 20261218031151 | pxs_tasks_and_earn_center |
| 20261218031651 | pxs_eip191_wallet_binding |
| 20261218043603 | pxs_90_day_demo_rewards |
| 20261219035525 | pxs_rewards_api_action_allowlist |
| 20261219041313 | pxs_activate_community_points |
| 20261219043108 | fix_pxs_quiz_digest_search_path |
| 20261219043122 | fix_pxs_quiz_digest_search_path |
| 20261219043141 | fix_pow_digest_search_path |
| 20261219055819 | pxs_pow_session_recovery_idempotency |
| 20261219063807 | pxs_task_feedback_resubmission |
| 20261219063903 | pxs_task_quiz_digest_schema_fix |
| 20261219065047 | community_hub_core |
| 20261219065237 | community_rate_limit_actions |
| 20261219085850 | atomic_community_moderation_and_report_deduplication |
| 20261219093104 | revoke_browser_table_access_rewards_engine |
| 20261219093505 | atomic_community_report_resolution |
| 20261219132917 | add_community_reports_reviewed_by_index |
| 20261220041041 | community_member_public_profile_fields |
| 20261220041337 | community_profile_sync_defaults |
| 20261220045056 | revoke_profile_sync_trigger_rpc_execution |
| 20261220045513 | preserve_canonical_member_identity_in_rewards_mirror |
| 20261220072025 | community_post_likes_and_service_role_only_access |
| 20261220072136 | community_platinum_founder_badge_support |
| 20261220094713 | fix_community_moderation_ambiguous_status |
| 20261220110003 | allow_community_toggle_like_rate_limit_action |
| 20261220111426 | add_community_comment_likes |
| 20261220111455 | community_comment_likes_and_rate_limit |
| 20261220121634 | community_advisory_polls |
| 20261220121722 | community_poll_vote_rate_limit |
| 20261220121920 | community_poll_atomic_vote |
| 20261220125649 | community_contributor_recognition |
| 20261220130520 | community_contribution_submissions |
| 20261220130547 | community_contribution_rate_limits |
| 20261220144345 | allow_profile_sync_and_member_admin_rate_limits |

## Included SQL source

- `supabase/migrations/*.sql` — versioned migration scripts committed to this repository.
- `supabase/manual-patches/*.sql` — manual SQL patch file(s), to be reviewed before use.

## Important safety notes

1. The migration ledger is not the same thing as the full database schema or a point-in-time backup.
2. Some live ledger names/versions do not have an identically named SQL file in this repository snapshot. Do not assume this ZIP contains every historical SQL statement that was applied.
3. Do not blindly re-run these migrations against either live project. Both projects already have migration history; use a backup and compare the schema first.
4. This package intentionally excludes Supabase service-role keys, database passwords, Cloudflare secrets, and other deployment credentials.

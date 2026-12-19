# PXS Production Readiness — 2026-12-19

## Verified live state

- GitHub Actions frontend checks for commit `b9d662f63f97f30082be3bced2661cb8e320159d`: completed successfully.
- Cloudflare Pages production deployment for the same commit: successful. Project: `pxs-innovation-frontend-git`.
- Supabase project `PXS-Rewards-Engine` (`marhvonpjcovnfhhvisk`): active/healthy.
- Supabase project `Pxs-Users` (`erwampzcvcsmftfqjwyi`): active/healthy.
- Supabase Edge Function `pxs-community-api`: deployed version 5.
- Supabase Edge Function `pxs-rewards-api`: deployed version 15.

## Applied security and consistency changes

### Rewards Engine
- Migration `20261219085850_atomic_community_moderation_and_report_deduplication` applied.
- Moderation is performed by a single PostgreSQL function that updates content and inserts the audit record in the same transaction.
- Report creation is serialized per reporter/target and returns an existing open report rather than inserting a duplicate.
- A partial unique index protects open reports against concurrent duplicate inserts.
- New RPC functions are executable only by `service_role`; direct authenticated and anonymous execution is revoked.

### Users project
- Migration `20261219085923_revoke_legacy_unverified_participation_completion` applied.
- `authenticated` and `anon` cannot execute `public.complete_px_participation(uuid)`; `service_role` retains execution.

## Reward retry behaviour

The deployed Rewards API reviews submissions through `pxs_review_task_submission`. The database function returns the existing row when a submission is already reviewed rather than changing it again. The API then invokes `pxs_demo_award_event` for approved submissions. That award function checks the ledger for the same user/event/reference and returns `already_awarded` when the award exists. This supports retrying a failed points write without duplicate points.

## Remaining production-readiness items

1. **Auth hardening:** Supabase's security advisor still reports leaked-password protection disabled in `Pxs-Users`. Enable it in Supabase Dashboard → Authentication → Settings / Password Security → Leaked password protection. This setting is not exposed by the connected Supabase management actions used in this session, so it has not been changed here.
2. **End-to-end acceptance testing:** Run real test-member journeys for registration, login, task submission/review, report submission, moderation, wallet binding, and participation. Do not use production member accounts for destructive test cases.
3. **Points terminology:** Keep `PXS_CREDIT` and Community Points as separate off-chain ledgers until the product owner approves a single conversion/redemption policy. Do not describe either as on-chain PXS tokens. No token supply, minting, or distribution rules were changed.
4. **Operational monitoring:** Review Edge Function logs and rate-limit behaviour during staged acceptance tests.

## Production safety

No member accounts, balances, referral records, existing reports, or token contracts were intentionally deleted or reset. No on-chain transactions were initiated. The frontend build and Cloudflare deployment were successful, but these checks do not by themselves constitute complete end-to-end certification.

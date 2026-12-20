> **Reconciliation addendum — 2026-12-21.** This report was first prepared against an earlier repository snapshot. It has now been checked against GitHub `main` at `739d928ab390f337194a7374b884861269ec0890`. The corrections below supersede any conflicting statements in the historical report body. The original findings are retained for traceability.

## Superseding verified updates

- **Current source:** GitHub `main` is `739d928ab390f337194a7374b884861269ec0890`.
- **Google/Apple sign-in icons:** PR #104 is merged. The provider icons are present in `main` at `fc63fafaf0bc6fc88df62e2b2ced53082b8c845a`. This confirms the UI icons only; Google and Apple OAuth provider configuration and end-to-end login remain unverified.
- **Production deployment:** Cloudflare Pages project `pxs-innovation-frontend-git` deployed commit `739d928ab390f337194a7374b884861269ec0890` successfully. Deployment ID: `f09b069e-bfd4-4238-ad67-a9b52733b1b5`; URL: https://f09b069e.pxs-innovation-frontend-git.pages.dev.
- **CI:** GitHub Actions run #346 (PXS frontend checks) and run #11 (source export) both completed successfully for commit `739d928`. The checks include `npm test`, Deno checks for the rewards/community Edge Functions, `npm run build`, and required output checks.
- **ZIP comparison:** The archive has 226 entries. All 46 SQL migration files match current `main` byte-for-byte. The sampled frontend pages, key JS modules, both primary Edge Functions, legacy participation functions, worker source, and most CSS/config files also match. Three inspected source files differ: `scripts/check-contracts.mjs`, `css/pxs-wallet.css`, and `service-worker.js`. Current `main` uses PWA cache `pxs-shell-v44`; do not replace it with the archive copy.
- **Git bundle:** Its refs point to bundle-only commits/branches (`main` at `62d8fc4`, `audit/fix-2026-12-21` at `c1c6e8c`, and `fix/wallet-hero-layout` at `af45fba`). These refs are not the current GitHub `main` history. Do not merge or push the bundle as a replacement for current `main`.
- **Limits:** The live database findings below are historical read-only observations from the original audit. They were not independently re-queried during this repository/archive reconciliation. No Supabase schema, data, secrets, or Edge Functions were changed. Browser smoke tests, real auth/OAuth/email delivery, and two-user RLS runtime tests remain outstanding.

---

# PXS Complete Audit — 2026-12-21

Scope: repository snapshot from `PXS-Supabase-Integrated-Cloudflare-Pages-fc63fafaf0bc6fc88df62e2b2ced53082b8c845a.zip`, live Supabase projects (read-only), Cloudflare Pages project `pxs-innovation-frontend-git`.

Method: Repo checks were run in a sandbox with no outbound network. Live checks used the Supabase and Cloudflare connectors with read-only queries only. No production data, schema, or function was changed.

## Severity summary

| Severity | Count | Status |
|---|---|---|
| CRITICAL | 0 | — |
| HIGH | 1 | Open (migration ledger drift) |
| MEDIUM | 1 | Open (leaked-password protection). Legacy function CORS verified live (resolved). |
| LOW | 4 | Open |
| INFORMATIONAL | 6 | Recorded |

## Findings

### HIGH-1 — Migration history drift between repo and live databases
- Evidence: Rewards project (`marhvonpjcovnfhhvisk`) has 45 applied migrations. Repo `supabase/migrations/` has 46 files. Names do not line up in both directions. About 16 repo files have no matching live name, including the member identity, avatar, and badge migrations dated 2026-12-20. About 15 live migrations have no matching repo file, including the community poll and contribution rate-limit migrations. Users project (`erwampzcvcsmftfqjwyi`) has 18 applied migrations, which also do not match the repo naming. Live-only example: `revoke_browser_destructive_table_privileges` (Users, 20261220224155).
- Impact: The repo cannot rebuild either database from scratch. Disaster recovery and new-environment setup are unreliable.
- Affected: `supabase/migrations/`, `supabase/LIVE-MIGRATION-INVENTORY.md`.
- Recommendation: Take a backup. Export each live schema with `supabase db pull` or `pg_dump --schema-only`. Compare against the repo SQL. Reconcile the ledger with `supabase migration repair` only after review. Do not rename repo files. Name-based matching here is approximate and needs a content diff, not just the list above.

### MEDIUM-1 — Leaked-password protection disabled (Users project)
- Evidence: Supabase security advisor `auth_leaked_password_protection`, level WARN.
- Impact: Users can register or change passwords to values found in breach corpora.
- Fix: Supabase Dashboard → Authentication → Passwords → enable leaked-password protection. The connector does not expose this setting, so it is an account-owner action.

### MEDIUM-2 — Legacy Edge Functions deployed but deprecated (RESOLVED for CORS; cleanup pending)
- Evidence: Read the live source of `start-participation`, `complete-participation`, `cancel-participation`, and `claim-daily-base` on Users project (`erwampzcvcsmftfqjwyi`, all version 3, verify_jwt true). Each matches the repo: origin is restricted to the PXS Pages origin, and no wildcard origin is present. The earlier "needs redeploy" note was out of date.
- Behavior: The frontend does not call these functions (only `scripts/check-contracts.mjs` references them). `complete-participation` calls `complete_px_participation`, whose EXECUTE grant was revoked from `authenticated` and `anon` by migration `20261219085923`, so it fails for users by design. Live check confirmed: `complete_px_participation` is executable only by `service_role`.
- Recommendation: Keep as deprecated. Deleting the four deployed functions is a production change and needs your approval.

### LOW-1 — Supabase CDN script has no Subresource Integrity hash
- Evidence: `@supabase/supabase-js@2.120.1` from jsDelivr is loaded without `integrity`. Documented in the 2026-12-21 audit.
- Fix: Compute the SRI hash from the pinned file and add `integrity` and `crossorigin`. This needs network access, which this sandbox does not have.

### LOW-2 — CSP allows inline styles
- Evidence: `style-src 'unsafe-inline'` in `_headers`. No inline scripts exist, so the risk is limited to style injection.
- Fix: Move inline styles to CSS files, then remove `unsafe-inline`.

### LOW-3 — Root `wrangler.jsonc` describes a Worker, not the Pages site
- Evidence: Root file configures `pxs-guide-ai`. Documented in the 2026-12-21 audit.
- Risk: Misconfiguration if the repo is deployed through a Workers Builds flow.
- Fix: Move it to `workers/pxs-guide-ai/` and update the contract test.

### LOW-4 — Unused second Pages project
- Evidence: Cloudflare account has `pxs-innovation-frontend` (domain `pxs-innovation-frontend.pages.dev`) with zero deployments. The active project is `pxs-innovation-frontend-git`.
- Fix: Confirm nothing links to the unused project, then delete it. Deletion is an owner decision.

### INFO-1 — Rewards project: 27 RLS-enabled tables with no policies
- Evidence: Advisor `rls_enabled_no_policy`, count 27. I checked grants with a read-only query. None of the 27 tables grants any privilege to `anon`, `authenticated`, or `PUBLIC`.
- Assessment: Deny-by-default. Browser clients cannot reach these tables, and the service role is used server-side. This is intended per the existing docs, not an exposure. Confirm the intent before adding any policy.

### INFO-2 — Users project: 2 RLS-enabled tables with no policies
- Evidence: `public.member_admin_audit_log` and `private.node_credentials`. Same pattern as INFO-1. The audit table should be checked for grants before the next admin change.

### INFO-3 — 16 unused indexes on Rewards project
- Evidence: Performance advisor `unused_index`. Traffic is still low.
- Decision: Keep them until real usage data exists, as the mission rules require.

### INFO-4 — Six stale active participation sessions
- Evidence: Recorded in the 2026-12-21 audit. The start function closes stale sessions when the same user starts again.
- Recommendation: Add a scheduled cleanup. Not a blocker.

### INFO-5 — Preview branch with unmerged auth work
- Evidence: Cloudflare shows preview deployments for `feature/google-apple-auth-icons` at commits `b202ba1…` and `bdddc79…`. Both succeeded. I did not review that branch, because I have no GitHub access. The Google and Apple icon work is therefore not confirmed on `main`.
- Recommendation: Review and merge or close that branch through a normal pull request.

### INFO-6 — Terminology in reward ledgers
- Evidence: Tables and functions use `demo_reward_*` and `PXS_CREDIT` naming. The docs state these are off-chain ledgers and not on-chain PXS tokens.
- Recommendation: Keep the off-chain wording in all public copy until the product owner approves a redemption policy. This is a product and legal decision.

## Positive verifications

- **Credit-once for rewards (live and repo).** Live unique indexes exist: `demo_reward_event_once_idx` and `demo_reward_daily_once_idx` on `demo_reward_ledger`, and `task_submissions_user_id_task_id_key` on `task_submissions`. The repo's award and submit functions use `on conflict ... do nothing` and return `already_awarded` or `already_recorded_no_credit`. This satisfies the mission's duplicate-credit requirement at the database level.
- **Reward functions restricted to service_role.** Repo migrations revoke `public, anon, authenticated` before granting `service_role`.
- **Secrets.** No service-role key, private key, or password in the repo. The only matches are env var names and `grant ... to service_role` statements.
- **Repo tests.** `npm test` passes: syntax, link, contract, PWA, wallet-safety, and EIP-191 binding checks. `npm run build` produces the Cloudflare output.

## Not audited in this pass

- Browser behavior, responsive layout, and the cinematic intro on devices.
- Registration, login, email confirmation, password reset, SMTP, and Google/Apple OAuth. These need test accounts and provider configuration.
- Runtime RLS tests with two test users.
- Edge Function type checks (Deno) and deployed-versus-repo source comparison.
- Performance advisor for the Users project.
- Preview branch content.

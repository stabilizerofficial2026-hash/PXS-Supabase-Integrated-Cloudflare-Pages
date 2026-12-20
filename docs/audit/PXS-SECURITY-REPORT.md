> **Reconciliation addendum — 2026-12-21.** This report was first prepared against an earlier repository snapshot. It has now been checked against GitHub `main` at `739d928ab390f337194a7374b884861269ec0890`. The corrections below supersede any conflicting statements in the historical report body. The original findings are retained for traceability.

## Superseding security-status corrections

- **Google/Apple icons:** PR #104 is merged into `main` at `fc63fafaf0bc6fc88df62e2b2ced53082b8c845a`. The old statement that the icon work existed only on an unmerged preview branch is obsolete. OAuth provider configuration and end-to-end authentication remain unverified.
- **Current source/deployment:** Current `main` is `739d928ab390f337194a7374b884861269ec0890`, and Cloudflare Pages deployed that exact commit successfully (deployment `f09b069e-bfd4-4238-ad67-a9b52733b1b5`). GitHub CI and source-export workflows passed for this commit.
- **Interpretation of migration drift:** The earlier report classified migration-ledger drift as a HIGH operational/recovery risk. That is not evidence by itself of a direct public data exposure. It still requires backups, schema exports, and reviewed reconciliation before any migration repair.
- **Verification boundary:** The live Supabase advisor/grant findings in the original report are retained as historical observations. They were not independently re-run during this archive/source comparison. No live database or security setting was modified.
- **Outstanding runtime checks:** Cross-user RLS isolation, email delivery, password reset, and Google/Apple OAuth still require safe test accounts and real end-to-end tests.

---

# PXS Security Report — 2026-12-21

## Summary
No critical or high-severity exposure was found in the areas checked. The main security gaps are configuration items that need the account owner: leaked-password protection, and the Rewards API version check (not re-read this pass).

## Row Level Security

Rewards project (`marhvonpjcovnfhhvisk`):
- RLS is enabled on all 27 public tables that the advisor reports.
- A read-only grant query confirmed that none of the 27 grants any privilege to `anon`, `authenticated`, or `PUBLIC`. Browser clients have no direct table access. Server functions run as `service_role` after validating the caller.
- The advisor reports "RLS enabled, no policies" for these tables. That is the intended deny-by-default design. Add policies only if a browser path needs direct reads, and add them with ownership checks.

Users project (`erwampzcvcsmftfqjwyi`):
- Two tables are flagged: `public.member_admin_audit_log` and `private.node_credentials`. Same deny-by-default pattern is expected. Verify grants on `member_admin_audit_log` before the next admin change.

Not yet verified: cross-user isolation with two real test accounts. This needs a runtime test that was not run in this pass.

## Authentication
- Leaked-password protection is disabled on the Users project. Owner action: Dashboard → Authentication → Passwords.
- Email confirmation, password reset, SMTP delivery, and Google/Apple OAuth were not tested. No delivery test was sent. The historical SMTP 535 errors are not re-verified.
- The repo's auth contract tests pass (`auth settings`, `OAuth entry points`).

## Authorization and reward integrity
- Reward credit-once is enforced in the database: unique indexes on `demo_reward_ledger` and `task_submissions`, plus `on conflict` handling in the award and submit functions. Retries return the existing result instead of crediting again.
- Admin and rewards functions are granted only to `service_role`. Public, anon, and authenticated execute rights are revoked.
- Rate limiting for API actions is implemented in the database and called from the Edge Functions. It fails closed.

## Edge Functions
- `pxs-rewards-api` and `pxs-community-api` validate the caller's token and use CORS restricted to the PXS origin.
- Legacy functions (`start-participation`, `complete-participation`, `cancel-participation`, `claim-daily-base`): deployed source read live and matches the repo CORS fix. The frontend does not call them. `complete-participation` fails by design because its RPC is service-role only.
- Deno type checks were not run here. CI runs them on push.

## Secrets
- Repo scan: no service-role key, private key, password, or token. Matches were env var names and SQL grant statements only.
- `.gitignore` excludes `.env`, `.env.*`, and `.dev.vars`. `.env.example` contains placeholders only.
- Browser config uses the public publishable key only.

## Headers, caching, and PWA
- `_headers` sets `no-cache` for the service worker and manifest.
- CSP allows `style-src 'unsafe-inline'` (low risk, no inline scripts).
- The Supabase CDN script has no SRI hash. Add one when network access is available.
- Preview deployments exist for `feature/google-apple-auth-icons`. Their content was not reviewed.

## Remaining risks
1. Leaked-password protection off (owner action).
2. Deprecated legacy functions still deployed (owner decision to delete).
3. Migration ledger drift makes it hard to prove what is deployed (HIGH, see audit).
4. No runtime RLS or cross-user test has been run.
5. No email or OAuth delivery test has been run.
6. Unused second Pages project (confirm and delete).

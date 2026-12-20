# PXS Production Readiness — 2026-12-21

Verdict: **NOT production-ready to declare.** Core build and deployment are healthy, but several acceptance criteria remain untested or open.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Frontend builds successfully | PASS | `npm run build` produced the Cloudflare output in the sandbox. |
| Repo checks pass | PASS | `npm test` passed: syntax, link, contract, PWA, wallet, EIP-191, and community checks. |
| Core pages work | NOT VERIFIED | No browser test in this pass. Last browser check is from the 2026-12-21 audit (headless Chromium, 11 dashboard tabs, no page errors). |
| Authentication works | NOT VERIFIED | Requires test accounts. |
| Google and Apple OAuth configured and tested | NOT VERIFIED | Icons are on preview branch `feature/google-apple-auth-icons`. Provider configuration is not confirmed. |
| Email confirmation and password reset tested | NOT VERIFIED | No delivery test sent. |
| Dashboard data correct | NOT VERIFIED | Needs test-member comparison against ledger. |
| Rewards cannot be duplicated | PASS (static and live schema) | Unique indexes exist live. Repo functions use `on conflict`. Concurrent-request test not run. |
| Wallet information trustworthy | PARTIAL | Repo checks confirm read-only wallet behavior with no signing or transactions. Live balance comparison not run. |
| RLS prevents unauthorized access | PARTIAL | Grant check confirms no browser privileges on Rewards tables. Two-user runtime test not run. |
| Edge Functions enforce authorization | PARTIAL | Repo code validates tokens. Legacy functions verified live against repo for CORS; deprecated, not called by the frontend. |
| No critical security vulnerabilities remain | PASS for CRITICAL | None found. HIGH and MEDIUM items remain open (see audit). |
| PWA behavior correct | PARTIAL | Repo PWA checks pass. Install and offline test on device not run. |
| Mobile experience stable | PARTIAL | 390 px layout checked in the 2026-12-21 audit. Physical Android test not run. |
| Cloudflare deployment succeeds | PASS | Production deployment for `fc63faf…` reports `deploy:success`. |
| Production smoke tests pass | NOT RUN | No outbound network from sandbox. Needs a browser run against the live URL. |
| Documentation reflects deployed system | PARTIAL | Repo docs are detailed but the migration ledger does not match live. |

## Passed checks
- Repo test suite and production build.
- Cloudflare production deployment for the matching commit.
- Live Rewards project: no security advisor findings beyond informational RLS notes; no browser-role grants on any public table.
- Live Users project: only leaked-password warning and informational RLS notes.
- Reward duplicate-credit constraints present live.
- No secrets in the repo.

## Failed checks
- Migration ledger does not match between repo and live (HIGH).
- Leaked-password protection disabled (MEDIUM).

## Outstanding blockers (need owner action or approval)
1. Enable leaked-password protection in the Users project dashboard.
2. Approve a backup, then a schema export from both live projects, then ledger reconciliation.
3. Decide on deleting the deprecated legacy Edge Functions (owner approval).
4. Provide two safe test accounts for auth, RLS, and reward tests.
5. Provide the GitHub access path (connector or patch review) for the fix branch and pull request.
6. Confirm the owner's decision on the unused `pxs-innovation-frontend` Pages project.
7. Product decision on the preview branch `feature/google-apple-auth-icons`: merge or close.

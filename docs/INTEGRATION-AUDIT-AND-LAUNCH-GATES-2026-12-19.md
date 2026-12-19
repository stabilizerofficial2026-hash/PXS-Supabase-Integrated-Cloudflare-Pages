# PXS Integration Audit and Launch Gates — 2026-12-19

## Changes completed in this pass

- Corrected the duplicate migration version in the repository. The quiz digest migration is now versioned as `20261219090001`, distinct from `20261219090000_community_hub_core.sql`.
- Expanded `scripts/check.mjs` to syntax-check all 11 browser JavaScript files, including PWA, cinematic intro, gallery and proof-of-work worker scripts.
- Added a CI assertion that all SQL migration filenames have unique numeric versions.
- GitHub Actions passed for commit `0d5dcf64c2e09f4821a87bb024e92d0a23d9955d`: JavaScript syntax, Deno checks for both Edge Functions, build and build-output checks.
- Cloudflare Pages production deployment for the same commit completed successfully: deployment `c66bb6fb`.

## Branch integration assessment

- The repository has 42 branches and no open pull requests at the time of this audit.
- Reviewed the relevant mining/PoW, wallet binding, task, community, admin, PWA and security branches against current `main`.
- These branches have diverged substantially from `main`. Their major foundations are already present in the current main tree and/or live Supabase migration history (tasks, verified PoW participation, EIP-191 wallet binding, demo points, owner/admin controls, rate limiting, community hub and PWA).
- No whole stale branch was merged. A wholesale merge would reintroduce older source and risk reverting newer fixes. Branches were retained; no branch was deleted.
- Future branch work should be rebased on current `main` and submitted through a PR with CI passing.

## Live service state

- Supabase Rewards Engine: security, performance and health checks reported no warnings.
- Supabase Users project: the remaining warning is leaked-password protection disabled.
- Rewards policy: disabled, with all PXS_CREDIT rates and caps zero.
- The separate 90-day Community Points program is configured active. Its points are off-chain demo/community points, not PXS_CREDIT or ERC-20 PXS.
- Community API: deployed version 5 with transactional moderation/audit RPC and duplicate-open-report protection.
- Rewards API: deployed version 15.
- Project A legacy completion RPC: authenticated and anon execution denied; service_role execution retained.

## Remaining launch gates

1. Enable Supabase Auth leaked-password protection in Project A. The connected Supabase management actions in this session do not expose this Auth setting. Dashboard path: Authentication → Settings / Password Security → Leaked password protection.
2. Configure and verify a project-owned email sending domain and SMTP provider. Test signup confirmation, resend confirmation and password reset delivery.
3. Run signed-in end-to-end acceptance tests with owner-controlled test accounts for registration, login, dashboard, tasks, participation PoW, referral qualification, Community Points, community reporting/moderation, wallet signature binding and expired sessions.
4. Complete an independent security review and production monitoring/rate-limit review.
5. Keep PXS_CREDIT issuance and on-chain token distribution disabled until the owner approves the separate economics, eligibility, terms, contract/distributor configuration and operational controls.

## Safety and scope

No user accounts, existing balances, referral records or existing community reports were deleted. No PXS token contract, supply, minting permissions or on-chain balances were changed. No production reward policy was enabled. The separate Community Points program was already active in the live database before this pass and was not modified here.

A successful static build and deployment do not prove all authenticated journeys, email delivery, wallet transactions, node telemetry or on-chain distribution are production-ready.

> **Reconciliation addendum — 2026-12-21.** This report was first prepared against an earlier repository snapshot. It has now been checked against GitHub `main` at `739d928ab390f337194a7374b884861269ec0890`. The corrections below supersede any conflicting statements in the historical report body. The original findings are retained for traceability.

## Superseding deployment status

- **Latest GitHub main:** `739d928ab390f337194a7374b884861269ec0890`.
- **Latest production deployment:** Cloudflare Pages project `pxs-innovation-frontend-git`, deployment `f09b069e-bfd4-4238-ad67-a9b52733b1b5`, URL https://f09b069e.pxs-innovation-frontend-git.pages.dev, status `deploy:success`, created 2026-12-20T23:10:50Z. Source branch `main`, exact source commit `739d928`.
- **Previous deployment:** commit `fc63faf` (which merged PR #104 and added Google/Apple provider icons) also deployed successfully as `f1126956-80f0-414f-afda-fcf8d2713f44`.
- **GitHub Actions:** PXS frontend checks run #346 and source export run #11 both completed successfully for `739d928`. The frontend workflow runs `npm test`, Deno checks for the two primary Supabase Edge Functions, `npm run build`, and checks required files in `dist/`.
- **OAuth and production smoke tests:** Not verified. A successful build/deploy does not prove provider OAuth, email delivery, login, dashboard, wallet, community, or physical-device PWA behavior.
- **Archive handling:** The ZIP was inspected by comparing its central-directory CRCs with files in current `main`. The bundle contains local-only refs and was not merged. Current `main` is newer in the wallet CSS, service worker (cache v44), and contract-check script.

---

# PXS Deployment Report — 2026-12-21

## Source revision
- Repository snapshot: `fc63fafaf0bc6fc88df62e2b2ced53082b8c845a` (from the uploaded ZIP).
- Cloudflare production deployment (`pxs-innovation-frontend-git`, branch `main`): commit `fc63fafaf0bc6fc88df62e2b2ced53082b8c845a`, deployment `f1126956-80f0-414f-afda-fcf8d2713f44`, created 2026-12-20T22:37:44Z, stage `deploy:success`.
- Match: the deployed commit equals the uploaded snapshot.
- I did not confirm that `fc63faf…` is still the current tip of `main` on GitHub. I have no GitHub access.

## Pull request
- None created. No GitHub access from the sandbox. No changes were made to merge.

## Build and checks
- `npm test` passed in the sandbox.
- `npm run build` passed in the sandbox.
- GitHub Actions run status: not checked (no GitHub access). Earlier CI status is in `docs/PRODUCTION-READINESS-STATUS-2026-12-19.md` for commit `b9d662f`, which is not the current commit.

## Preview deployments observed
- `feature/google-apple-auth-icons` at `b202ba1e47f7854574e48ea923ebdb378818b812` and `bdddc79a1295b0ee459b9b5511a1348919fd33c5`, both `deploy:success`. Not reviewed, not merged.

## Other Cloudflare Pages projects
- `pxs-innovation-frontend`: no deployments. Candidate for removal after owner confirmation.

## Supabase Edge Functions
- Not redeployed in this pass. Legacy Users-project functions were read live and already match the repo CORS fix (version 3). Rewards API versions (15 and 5) were not re-read in this pass.

## Production smoke test
- Not run. The sandbox has no outbound network. Required checks: home, login, dashboard, wallet, community, intro video, and PWA manifest on `https://pxs-innovation-frontend-git.pages.dev`.

## Status
- Cloudflare deployment for `fc63faf…`: **confirmed successful by the Cloudflare connector.**
- Production smoke tests: **not run.**
- Fix branch and pull request: **not created.**

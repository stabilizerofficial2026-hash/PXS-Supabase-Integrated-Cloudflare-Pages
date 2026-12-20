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

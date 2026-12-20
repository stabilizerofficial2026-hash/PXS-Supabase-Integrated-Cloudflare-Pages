> **Reconciliation addendum — 2026-12-21.** This report was first prepared against an earlier repository snapshot. It has now been checked against GitHub `main` at `739d928ab390f337194a7374b884861269ec0890`. The corrections below supersede any conflicting statements in the historical report body. The original findings are retained for traceability.

## Superseding change record

- The original audit pass described a local-only branch and no application-code changes. That remains an accurate description of that local audit pass.
- Afterward, commit `739d928ab390f337194a7374b884861269ec0890` was added to GitHub `main` by upload. It added the ZIP, Git bundle, and five report copies only; it did not replace application source files.
- Cloudflare automatically built and deployed that upload commit successfully (deployment `f09b069e-bfd4-4238-ad67-a9b52733b1b5`). GitHub Actions frontend checks and source-export workflow also passed.
- Archive comparison found all 46 migration files and the inspected primary app/Edge Function files identical to current `main`. Three inspected source files differ; the archive versions must not overwrite current `main`.
- No Supabase data/schema/function changes were made during this reconciliation. No new live security or runtime behavior was changed.

---

# PXS Fix Report — 2026-12-21

## Changes made in this pass
- **Repository:** only `docs/audit/` (five report files) was added, on local branch `audit/fix-2026-12-21`. No application code, configuration, or tests changed.
- **Live Supabase:** none. Only read-only queries and advisor calls were run.
- **Cloudflare:** none. Only read-only deployment queries were run.
- **Git:** local commits only (baseline, audit reports, local merge). Nothing has been pushed, and no pull request exists. The sandbox has no GitHub access.

## Why no code fixes were made
Every defect I found in this pass needs one of the following before it can be fixed safely:
- A schema export and reconciliation, with a backup (migration drift).
- An owner action in the Supabase dashboard (leaked-password protection).
- Redeploy of legacy Edge Functions is not needed: their live source already matches the repo.
- Network access to compute a hash (SRI for the Supabase CDN script).
- A GitHub branch and pull request, which I cannot create from here.

I did not make changes that I could not test. The mission rules require verified fixes only.

## Fixes already in the repo (from earlier passes, not re-applied here)
These are documented in `docs/history/AUDIT-2026-12-21.md`. Re-verified by the repo checks in this pass:
- Public whitepaper and guide files are published (broken links fixed).
- Link guard added to `npm test`.
- Duplicate image and unreferenced reference board removed from the public build.
- Unescaped HTML in the information dialog fixed.
- Missing `escapeHtml` helper fixed in the addons script.
- Legacy Edge Function CORS restricted in the repo. Verified live: the deployed legacy functions already have this code.
- Service-worker cache bumped to `pxs-shell-v44`.

## Tests run
| Test | Result |
|---|---|
| `npm test` (syntax, links, contracts, PWA, wallet, EIP-191, community, PoW, Guide AI) | Passed |
| `npm run build` | Passed |
| Secret pattern scan of repo | No secrets found |
| Supabase security advisor (Users, Rewards) | Reviewed; see audit |
| Supabase performance advisor (Rewards) | Reviewed; unused indexes left in place |
| Grant check on 27 Rewards public tables | No browser-role grants |
| Reward unique-index check (live) | Present |
| Migration ledger comparison (both projects) | Drift found |
| Deno type-check of Edge Functions | Not run (no Deno in sandbox) |
| Browser, auth, OAuth, email, RLS runtime tests | Not run |

## Next fixes, once approved
1. Backup and schema export for both projects, then ledger reconciliation.
2. Enable leaked-password protection (owner).
3. Decide whether to delete the four deprecated legacy functions (owner approval; no frontend callers).
4. Add SRI for the Supabase CDN script.
5. Move `wrangler.jsonc` to `workers/pxs-guide-ai/`.
6. Remove `unsafe-inline` from the CSP after moving inline styles.

# PXS audit · 2026-12-21 · APK icon, Job Fair merge, frontend and backend

Scope: frontend (static site on Cloudflare Pages), backend (Supabase projects `Pxs-Users` and `PXS-Rewards-Engine`), the Android APK build, and the Pax Silica Global Talent portal merged into the Job Fair.

Supabase was read-only throughout: security advisors, SQL reads of function definitions, storage policies, RLS flags, and table lookups. No schema or data was changed.

## Fixed in this change

| # | Severity | Area | Finding | Fix |
|---|---|---|---|---|
| F1 | High | Frontend | `job-fair.html` (all Job Fair logic) and `install.html` (install button and service-worker registration) used inline `<script>` blocks. `_headers` allows only `script-src 'self' https://cdn.jsdelivr.net` with no `unsafe-inline`, so both pages' scripts were blocked in production. | Moved to `js/job-fair.js` and `js/install-page.js`. `scripts/check-contracts.mjs` now fails if an inline `<script>` returns to either page. |
| F2 | High | Frontend | The uploaded Talent Portal could not run on the site as delivered. It loaded Tailwind from `cdn.tailwindcss.com` (blocked), used an inline script (blocked), posted CVs to an external R2 worker (outside `connect-src`), and framing is denied by `frame-ancestors 'none'`. | Merged as a section in `job-fair.html`. Tailwind is compiled locally into `css/talent-portal.css` (`scripts/build-talent-css.mjs`), so the CSP is unchanged. |
| F3 | High | Data | The portal re-rolled every country total and role split with `Math.random()` on each page load, so visitors saw different numbers. | Replaced with a fixed proportional split (largest-remainder, same portal weights). Total stays 809,161 and the sum is verified on load. The "Randomize" control is removed. |
| F4 | High | Security | The portal posted applications with the public anon key to `pax_silica_applications`, with no member sign-in. Those tables do not exist in either Supabase project (verified). | Apply hands off to the existing member-only form, which calls `pxs_submit_job_application` (requires `auth.uid()`, a member profile, and CV paths in the caller's own folder). The portal's backend-config modal, which let visitors type Supabase credentials, is removed. |
| F5 | Medium | APK | The APK launcher and adaptive foreground both used the PWA icon with no safe-zone padding, so Android's mask could clip the cube. Output was named `PXS-Innovation-Android.apk`. | New official APK icon: 512 px square master (`assets/icons/apk/PXS-apk-icon-512.png`) and a 432 px adaptive foreground with the cube inside the 66% safe zone. Background `#000000` matches the icon. Artifact and release file renamed `PXS.apk`. Launcher label is `PXS` (`capacitor.config.json`). |
| F6 | Medium | PWA | Service-worker shell cache did not include the Job Fair assets. | Cache bumped to `pxs-shell-v45`, and `/job-fair.html`, `/js/job-fair.js`, `/js/job-fair-talent.js`, `/css/talent-portal.css` added to the precache. The contract tests were updated to v45. |
| F7 | Low | APK | Duplicate `mkdir` line in the workflow. | Removed. |

## Open items

| # | Severity | Owner | Item |
|---|---|---|---|
| O1 | Medium | You (Supabase dashboard) | Leaked-password protection is disabled on `Pxs-Users` (advisor `auth_leaked_password_protection`). Enable it under Authentication → Passwords. This cannot be changed from the tools available here. |
| O2 | Low | You | Only the APK icon was replaced. The PWA manifest and home-screen icons (`pxs-icon-180/192/512.png`) still use the old mark. Say if they should match. |
| O3 | Low | Frontend | The Job Fair headings use `font: 600 23px 'Space Grotesk'` with no generic fallback. If the font fails to load, headings fall back to the browser serif. Adding `, system-ui, sans-serif` is a one-line change. |
| O4 | Low | You | The Talent section keeps the portal's "(demo data)" label beside the totals. Remove it once the figures are confirmed. |
| O5 | Info | You | The fixed split is a proportional model from the portal's weights, not a real allocation. The per-country numbers therefore differ from the random ones the portal showed. Real figures would need a table (not created). |

## Verified

- `npm test` (the same gate the APK workflow runs before building) exits 0, including the new CSP guard.
- Browser test in Chromium against the built `dist/`, with the site's actual `_headers` CSP applied to every response: 19 of 19 checks pass. Checks cover zero CSP refusals, zero runtime errors in the talent script, 27 cards, the 809,161 total, deterministic values across reloads, filters, search, the empty state and reset, the role modal, Apply blocked for visitors who are not signed in, the existing Job Fair grid still rendering 20 cards, and no horizontal overflow on a 390 px phone.
- APK icon step: the workflow's own Python block was run on the new assets. It produced 48 px (mdpi), 192 px (xxxhdpi), and 432 px foreground resources, with correct adaptive-icon references and a `#000000` background.
- Backend (read-only): `pxs_submit_job_application` definition reviewed and sound. `pxs-job-applications` bucket is private, with member-scoped policies. `pxs_job_applications` and `member_profiles` have RLS enabled. Advisor WARN on the SECURITY DEFINER function is expected for this design. Remaining RLS "no policy" advisories (Pxs-Users: `member_admin_audit_log`, `private.node_credentials`; Rewards: 27 tables) are deny-by-default for browser roles and consistent with the revoke-browser-access migrations. Client code contains only the two publishable keys in `js/pxs-config.js`. No service-role or secret key was found in JS, CSS, or HTML.

## Not verified in this environment

- The APK build itself (needs the Android SDK and GitHub Actions). Run the `Build PXS Android APK` workflow with `workflow_dispatch`, or push to `main`.
- Live Cloudflare Pages deploy and a real member sign-in with the production Supabase project. The sandbox is offline, so the Supabase CDN and Google Fonts could not load. The gate was tested with those requests blocked.
- GitHub push. The sandbox has no GitHub access. The updated repository is delivered as a zip.

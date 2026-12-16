
# PXS Hybrid Participation — backend foundation (v9)

This release adds the first Supabase integration foundation while preserving the existing PXS interface and visual assets.

## What is now implemented in source

- Supabase browser authentication wiring for email/password registration, login and password-reset flow.
- Registration metadata supports `full_name` and an optional invitation code from `?ref=CODE`.
- SQL migration for profiles, admin roles, reward policies, participation sessions, immutable reward ledger, daily claims, referrals, node registry and node heartbeat records.
- Server-timed participation start/complete RPCs. A client cannot submit its own elapsed time or credit amount.
- Daily base-credit claim RPC with one claim per UTC day.
- Admin-only referral qualification RPC. Referral credits are not awarded merely because a person registers.
- Row-level security policies and direct-client write restrictions for reward, session, referral and node records.
- Two Supabase Edge Functions (`start-participation`, `complete-participation`) that validate the signed-in user before calling the protected database RPCs.

## Still intentionally not active

- Reward policy is inserted **disabled**, with all rates set to zero. Do not enable credits until the owner approves rates, daily caps, session limits, qualification criteria and terms.
- `PXS_CREDIT` is an off-chain participation unit. It is not an ERC-20 token, is not transferable and is not a promise of future token allocation.
- `PXS_TOKEN` distribution is a separate ledger category and is not implemented as a claim or transfer action.
- Node registry and heartbeat schema are ready for a trusted node service, but there is no real node agent, mining protocol, hardware compute or live telemetry connected.
- Wallet connection, token contract reads, transfers, swaps, token price feed and on-chain reward distribution remain disconnected pending the contract/network details and a separate security review.
- Admin UI, automated anti-fraud/device controls, email templates/domain configuration, monitoring and production QA remain to be completed.

## Setup

1. Create a Supabase project.
2. In Supabase SQL Editor, run:
   `supabase/migrations/202612160001_pxs_hybrid_participation.sql`
3. In `js/pxs-config.js`, fill in only the project URL and the **anon/public** key from Supabase Project Settings → API.
   - These are browser-visible values.
   - Never place the service-role key, database password or wallet private key in this file or in the ZIP.
4. Configure Supabase Auth → URL Configuration:
   - Set the production site URL.
   - Add the deployed `login.html` URL to the redirect allow-list.
   - Configure email confirmation and SMTP before public registration.
5. Deploy the Edge Functions with the Supabase CLI:
   - `supabase functions deploy start-participation`
   - `supabase functions deploy complete-participation`
6. Assign the first owner role manually from the Supabase SQL Editor after the owner's account has been created. Replace the UUID with the actual `auth.users.id`:
   `insert into public.admin_roles (user_id, role) values ('OWNER-USER-UUID', 'owner');`
   Never expose a way for a user to assign their own admin role.
7. Keep `reward_policies.enabled = false` until all reward rules and legal/product wording are approved.

## Reward policy administration

An owner/admin can update the single policy row in Supabase after review. Supported fields:
- `daily_base_credits`
- `participation_credits_per_minute`
- `referral_credits_per_qualified`
- `max_daily_credits`
- `min_session_seconds`
- `max_session_seconds`
- `enabled`

The participation completion RPC uses server timestamps, enforces the configured session bounds and applies the daily participation cap. The daily claim RPC permits one daily base claim per UTC date. The referral qualification RPC is restricted to owner/admin and uses a unique ledger reference to prevent duplicate commission entries.

## Important production hardening before launch

- Review the SQL migration with a Supabase/Postgres engineer and apply it first to a staging project.
- Add CAPTCHA / abuse controls to signup and rate-limit participation endpoints at the edge.
- Define how a referral becomes qualified; the current qualification action is manual admin approval.
- Define whether credits expire, how reversals/disputes work and whether credits have any redemption value.
- Add a formal audit log for policy changes and admin actions.
- Build trusted node-agent authentication and signed telemetry ingestion before reporting any node as active.
- Add wallet and token-contract integration only after the owner supplies the verified contract address and exact chain.
- Complete browser/mobile QA, RLS tests and independent security review before production launch.

## Frontend configuration

`js/pxs-config.js` contains empty placeholders by design. Until configured, the login page remains safely non-operational and tells the user that Supabase is not configured. The original cinematic intro, gallery, dashboard overview, styles, logo, icons and other supplied assets are preserved.


## Existing project integration update (2026-12-16)

The connected project already has the secure core migrations applied. Do not run the older v9 SQL migration from this ZIP against that project. Deploy the current Edge Function sources under `supabase/functions/` instead. Configure `PXS_ALLOWED_ORIGINS` to the exact Cloudflare Pages origin(s). The frontend's `js/pxs-config.js` contains the public project URL and publishable key only.

Cloudflare Pages settings: build command `npm run build`; build output directory `dist`; root directory `.`.


## Current A/B project split (2026-12-16)

- Project A (`erwampzcvcsmftfqjwyi`) owns Supabase Auth and canonical user identity.
- Project B (`marhvonpjcovnfhhvisk`) owns reward accounting. Its deployed `pxs-rewards-api` Edge Function verifies the incoming A access token against A's Auth endpoint, then calls B's reward RPCs with B's server-side service-role key.
- The frontend uses A's client for sign-in/session management only. It calls B's Edge Function for dashboard reward data, participation start/completion and daily claims.
- B's public reward tables have RLS enabled and no client policies. Keep browser access blocked; the Edge Function is the only intended application path.
- B's function has `verify_jwt=false` because it accepts an A-issued JWT and performs explicit verification against A. Preserve this only while that custom verification remains in the function.
- Keep both reward policies disabled with all rates at zero until rates, caps, eligibility and launch terms are approved.
- The API now rejects browser origins outside `PXS_ALLOWED_ORIGINS`; if unset, it allows only `https://pxs-innovation-frontend-git.pages.dev` and the exact hardening preview alias `https://integration-a-b-hardening-cl.pxs-innovation-frontend-git.pages.dev`. If `PXS_ALLOWED_ORIGINS` is configured in Project B Edge Function secrets, it overrides these defaults; include the production origin and any preview origin you intentionally test.
- The API reads the authenticated user's own `profiles` row from A using the A-issued bearer token and A's self-read RLS policy. It mirrors A's canonical `referral_code` and resolved `referred_by` user ID into B, then creates the B referral row idempotently. It does not trust editable auth metadata for inviter attribution. A's `on_auth_user_created_px` trigger is the source of truth for referral resolution.
- B now has a private `pxs_api_rate_limits` table and a `pxs_consume_api_rate_limit` RPC. The RPC is executable only by `service_role`; the Edge Function enforces per-user/per-action limits per 60-second window (dashboard 60, start 5, complete 5, cancel 5, daily claim 3). The limiter fails closed if unavailable. This is account-level protection, not IP-level DDoS protection; retain platform-level abuse controls for public launch.
- The B publishable key in `js/pxs-config.js` is browser-safe. The B service-role key must remain in B's Edge Function environment and must never be committed.


## Current verified deployment state — supersedes legacy v9 setup instructions

The earlier v9 single-project setup steps in this document are historical. **Do not run the v9 migration or deploy the old `start-participation` / `complete-participation` functions to the current A/B projects.** The deployed architecture is:

- Project A (`erwampzcvcsmftfqjwyi`) owns Supabase Auth and canonical profiles.
- Project B (`marhvonpjcovnfhhvisk`) owns reward profiles, participation sessions, daily claims, referrals and ledger.
- Cloudflare Pages production: https://pxs-innovation-frontend-git.pages.dev
- Browser authentication is performed against A. The browser passes A's access token to B's `pxs-rewards-api`; B verifies it against A Auth and uses B's service-role key only server-side.
- The B Edge Function uses `verify_jwt=false` only because it implements this explicit A-token verification itself. Do not change this without redesigning and testing authentication.
- B reward tables remain RLS-enabled with no browser policies. Do not expose service-role credentials or add broad table policies.
- The current API hardening includes exact-origin CORS, canonical referral synchronization and server-side per-user/action rate limiting. CORS is not authentication or DDoS protection.
- Reward policies are disabled and every reward rate is zero. Do not enable them as part of deployment validation.
- The current participation feature is server-timed off-chain credit accrual. It is not Proof-of-Work, token mining or ERC-20 distribution.

### Remaining launch gates

1. Configure a domain owned by the project owner, verify it with an email provider such as Resend, publish SPF/DKIM and an appropriate DMARC policy, then configure that provider as the SMTP sender in Project A's Auth settings. A `pages.dev` hostname is not a sending domain.
2. Verify signup confirmation, resend-confirmation and password-reset delivery, then repeat signup/login tests without triggering provider rate limits.
3. Complete a signed-in production browser test using an owner-controlled account. Confirm dashboard reads and API actions, profile/referral synchronization, logout and expired-session behavior. Never share passwords or tokens with reviewers.
4. Run repository CI and mobile/browser QA, review security findings, and complete an independent security review before public launch.
5. Keep rewards disabled until rates, caps, eligibility, abuse controls, terms and accounting treatment are separately approved.

Cloudflare Pages deployment success confirms the static build only. It does not prove email delivery, signed-in API behavior, wallet functionality or token distribution.

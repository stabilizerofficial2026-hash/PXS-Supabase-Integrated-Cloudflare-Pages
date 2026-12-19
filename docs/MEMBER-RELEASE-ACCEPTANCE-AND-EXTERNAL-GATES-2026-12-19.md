# PXS member release gates — 19 December 2026

## Verified production state

- Cloudflare Pages production deployment for commit `5f0a892712d81f934c9392cabbb5366c56d60976` completed successfully.
- GitHub CI run #156 completed successfully: browser JavaScript syntax checks, Supabase Rewards Edge Function Deno type-check, Pages build, and build-output verification.
- Rewards Engine and Users Supabase projects both report `ACTIVE_HEALTHY`.
- Rewards Engine security, performance, and health advisors report no findings at the latest check.
- Browser roles have no direct table SELECT privileges on the Rewards Engine public tables; the Edge Function uses the service role after validating the Users-project access token.
- The community report resolution RPC is transactional: report state and admin audit event commit or roll back together. Execute is revoked from PUBLIC, anon, and authenticated; service_role alone has execute.
- No member balances, reward policy values, referrals, community posts/reports, or token contract state were changed by this release work.

## Platform and product limitations discovered

1. The Supabase organization is on the Free plan. Supabase documentation states leaked-password protection is available on Pro and above. The Auth advisor warning cannot be remediated on this plan by changing application code. Upgrade the organization/project plan before enabling this control.
2. Production Auth email delivery requires custom SMTP. Supabase's built-in sender is restricted to pre-authorized team addresses and is not intended for production. No SMTP provider credentials, verified sender domain, or delivery test were supplied or configured.
3. The Users project has 6 profile rows; the Rewards Engine has 4 synced profile rows. This may represent members who have not yet entered the rewards flow. Do not bulk-copy or reconcile profiles without checking each identity mapping and referral attribution.
4. The Users project has no admin_roles rows; the Rewards Engine has one admin role. The Rewards API and Community API must continue to authorize privileged operations against the Rewards Engine's role registry. Do not create or assign another administrator without owner identity confirmation.
5. A live signed-in member journey has not been run in a real browser with an owner-approved test account. Do not label registration, email confirmation, password recovery, task submission/review, referral qualification, PoW session completion, or wallet signature binding as end-to-end verified.
6. Nodes are a registry/heartbeat foundation, not deployed decentralized mining hardware or a consensus network. Participation sessions are server-timed app participation and are not blockchain mining.
7. No live market price feed is connected. Do not display illustrative chart values as market data.
8. PXS_CREDIT policy remains disabled and zero-valued. Community Points remain a separate off-chain program. No PXS token mint, transfer, or distribution was performed.

## Required release acceptance

### Owner / platform actions
- Upgrade Supabase to a plan that supports leaked-password protection, then enable it in Authentication > Settings > Password Security.
- Configure a transactional email provider using Supabase Authentication > SMTP. Verify sender-domain SPF, DKIM, and DMARC. Keep email confirmation enabled.
- Add the production site and exact auth callback URLs to Supabase Auth URL configuration. Verify password-reset and email-confirmation redirects.
- Provide a dedicated test mailbox/account controlled by the project owner. Do not use a real member's account for acceptance tests.

### Test sequence
1. Register a new test user; verify confirmation email, confirmation link, profile creation, and referral attribution when a valid referral code is supplied.
2. Sign out and sign in; verify session persistence, token refresh, and dashboard data loading.
3. Request password recovery; open the email, set a new password, and verify old credentials no longer work.
4. Start, complete, and cancel a participation session; verify server-side elapsed time, challenge validation, duplicate prevention, and history. Verify no PXS_CREDIT is issued while the policy is disabled.
5. Submit a task, review it as an authorized administrator, retry approval, and verify idempotent Community Points accounting.
6. Qualify/reject a referral as an authorized administrator; verify audit history and idempotency.
7. Create a community post/comment/report; resolve and dismiss a report; verify unauthorized accounts cannot moderate and each successful action has exactly one audit record.
8. Bind a wallet using a fresh EIP-191 signature; reject wrong-wallet, stale-nonce, replayed, and malformed signatures. Do not sign or submit an on-chain transaction.
9. Test session expiry, logout, network loss, rate limiting, and mobile layouts on Android Chrome.

## Launch decision

**Status: controlled pre-launch / not yet production-ready for public onboarding.**

Code build and deployment are green, and the documented database hardening is live. Public launch remains blocked by email deliverability setup, the Free-plan leaked-password-protection limitation, and uncompleted real-account end-to-end acceptance. These are genuine external or user-identity dependencies; they cannot be honestly marked complete by static checks or by fabricating test accounts.

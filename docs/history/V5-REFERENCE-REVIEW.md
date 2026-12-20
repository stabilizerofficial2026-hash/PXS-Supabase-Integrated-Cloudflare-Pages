# v5 Reference Bundle Review — Integration Notes

## What was integrated
- `PAX_SILICA_WHITEPAPER.md` is included as the source document.
- `whitepaper.html` presents that supplied concept paper within the PXS frontend package.
- The existing Ecosystem page now links to the concept paper.
- The original v9 application layout, Intro → Gallery → Login path, dashboard, assets, and hybrid participation foundation are retained.

## What was deliberately not copied into the live app

### v5 `index.html` and `pxs_cloud_miner_v2.html`
These are separate standalone interfaces and do not match the approved v9 frontend. The v5 `index.html` stores balances, mining start times, referral counts, and check-ins in browser localStorage. It initializes a local balance of 12.5 PXS and awards additional local PXS from client-side calculations. These values are not blockchain balances or server-validated rewards. They must not be presented as real PXS mining or issuance.

The v5 files also contain a hardcoded address described as a Sepolia test address in the README. It is not treated as the user's production PXS contract address and is not connected to the integrated wallet UI.

### v5 `supabase_pxs_setup.sql` and `supabase_pxs_ready.sql`
Not imported. The scripts use a different `miners` / `mining_logs` schema from the v9 hybrid participation design. The ready script also creates a public SELECT policy on `miners`, which can expose email, balance, referral and wallet fields; its self-update policy is not column-restricted; and the security-definer claim functions accept a miner ID with a conditional ownership check that does not reject an unauthenticated caller when `auth.uid()` is null. These are not suitable as-is for the app's reward system.

The integrated v9 migration instead uses authenticated user profiles, server-side participation sessions, an off-chain `PXS_CREDIT` ledger, RLS, and disabled reward rates by default. It still requires staging deployment and independent security review before production.

### v5 `pxs_guard_worker.js` and `wrangler.toml`
Not imported. The Worker is not a complete anti-bot system: user-agent blocking is bypassable and can reject legitimate clients, the default CORS origin is wildcard, and the proxy does not itself implement robust per-user reward abuse controls. The cron keep-alive is not a substitute for a production availability plan.

### v5 `PXSAirdrop.sol`
Not imported or deployed. It is a separate sample Merkle airdrop contract, not a verified integration with the user's PXS token. It needs independent Solidity security review, chain-specific configuration, funding/allowance design, claim-period and recovery policy, and confirmation of the actual token contract before any deployment.

## Important distinction
The whitepaper describes a proposed PAX SILICA Global Digital Economic Network. It explicitly says the proposal is separate from the international Pax Silica initiative and does not claim that initiative approved or authorized the proposed network. The app therefore labels it as a concept paper and does not imply official endorsement, institutional partnership, token backing, or regulatory approval.

## Remaining work
- Apply the included Supabase migration to a staging project and test all RLS and RPC behavior.
- Configure production Supabase URL and anon key using the documented public-client configuration; never place service-role keys or private keys in frontend files.
- Add CAPTCHA, signup throttling, abuse detection, admin action audit logging, and node-agent authentication.
- Define reward policy and legal terms before enabling any credits.
- Integrate the real PXS contract only after the owner supplies the verified contract address and exact EVM network.
- Complete browser/mobile testing and independent security review.

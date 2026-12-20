# PXS Innovation Token — Frontend Source Kit

This kit provides the reusable source assets for rebuilding the supplied PXS mobile UI concept as a real responsive web app.

## Included
- `assets/logos/`: official PXS logo assets supplied by the project owner.
- `assets/icons/`: locally authored SVG navigation/action icons.
- `docs/reference/pxs-mobile-concept-reference.png`: supplied visual reference board (kept in the repo, not published to the site).
- `css/pxs-design-system.css`: mobile-first design tokens, cards, buttons, navigation, auth panel and responsive rules.
- `components/brand.html`: reusable HTML brand lockup example.

## Font stack
The CSS imports Inter and Space Grotesk from Google Fonts. If the app must work fully offline, download and self-host licensed font files and replace the `@import` with local `@font-face` declarations.

## Use
1. Copy `assets/` and `css/` into the frontend public directory.
2. Link the stylesheet:
   `<link rel="stylesheet" href="/css/pxs-design-system.css">`
3. Use the `pxs-*` classes in your HTML.
4. Use SVG icons as images, for example:
   `<img class="pxs-icon" src="/assets/icons/home.svg" alt="">`

## Important accuracy notes
The original AI showcase is a flattened raster image. It did not contain extractable source CSS, independent icons, or separate background layers. This kit supplies recreated, editable frontend assets inspired by that reference, not hidden original source files.

All balances, mining rates, token prices, reward values, and network states shown in concept artwork are illustrative only. Connect real data before presenting them as live values.

---

## Additive improvements (PXS Original + Add-ons)

This folder includes the original 29-file frontend source kit and a small additive enhancement layer. The original overview/dashboard markup, main stylesheets, logos, icons and reference artwork are retained. The overview remains the default page and keeps its original layout.

### Added files
- `css/pxs-addons.css` — additional component styles using the existing PXS navy, cyan and glass-panel design language.
- `js/pxs-addons.js` — separate Mining, Nodes, Rewards, Wallet, Ecosystem, Analytics and Settings views, plus local preview dialogs for wallet connection, notifications and profile.
- `login.html`, `css/auth-preview.css`, `js/auth-preview.js` — optional login, registration and password-reset UI preview.
- `docs/history/AUDIT-AND-CHANGES.md` — audit findings, change list and validation status.

### How to preview
1. Extract the ZIP.
2. Open `index.html` using a local development server (recommended) or a browser.
3. Select Mining, Rewards, Wallet, Ecosystem, Analytics or Settings from the existing navigation.
4. Open the optional authentication preview through Settings → Login preview, or open `login.html` directly.

### Scope and accuracy
- The original Overview page is retained; additions are loaded from separate CSS and JavaScript files.
- The new views reuse the original cards, panels, colors, icons and typography rather than replacing the original visual system.
- Login, registration, password reset, wallet connection, send/receive, mining, rewards, nodes, analytics and market data are interface previews only. They are not connected to authentication, a wallet provider, a blockchain or a backend service.
- No transaction is sent, no account is created, no mining session runs, and no live token or network data is claimed.
- Do not enter real passwords or wallet secrets in this frontend preview.


## Intro gallery (new additive entry page)

- `intro.html` — responsive PXS introduction and swipeable gallery.
- `css/pxs-intro-gallery.css` and `js/pxs-intro-gallery.js` — isolated gallery styles and behavior; existing dashboard and login files are not modified.
- `assets/intro-gallery/` — six supplied PXS ecosystem/mining visuals plus the supplied clean vertical blockchain world-map/crystal background.

### Preview
1. Extract the ZIP and run the folder with a local web server.
2. Open `intro.html` to view the new intro gallery.
3. Swipe or use the arrows/dots to move between slides. Tap an infographic (or its enlarge control) to open the full-resolution image. Use + / − / Reset to zoom into small text and scroll or swipe to pan; tap outside or press Escape to close.
4. Select **Enter PXS** to continue to `login.html`, or **View overview** to open the existing dashboard.

The gallery remains an additive route. The prior dashboard entry page is preserved as `dashboard.html`; the new root `index.html` plays the cinematic video first and then opens `intro.html`.


## Cinematic entry sequence (2026-12-15)

- `index.html` is now the public entry page and plays the owner's supplied 7.3-second portrait PXS intro video (`assets/video/pxs-cinematic-intro.mp4`). It uses muted autoplay for mobile-browser compatibility, provides a sound toggle, a skip link, a poster fallback, and advances to `intro.html` when playback ends.
- The previous dashboard `index.html` is preserved as `dashboard.html`; its dashboard markup and existing app assets are retained.
- The gallery's overview links and the login page's return links now point to `dashboard.html`.
- The intended visitor path is `index.html` → cinematic video → `intro.html` gallery → `login.html`; the gallery also offers a direct dashboard overview link.
- No backend or authentication integration has been added. Existing login controls remain a frontend preview until Supabase is connected.

## Registration refinement (2026-12-15)

- Registration now uses the same PXS glassmorphism card, world/crystal background, logo lockup, blue controls and responsive layout as login.
- Added full name, email, password, password confirmation, password visibility controls, minimum eight-character password validation, and a required account-terms acknowledgement checkbox.
- Login, registration and password-reset modes share the same page and retain the same visual system. Mode-specific fields and helper text are shown only when relevant.
- This remains a frontend-only preview. The terms acknowledgement is a UI placeholder, no account is created, no password is transmitted, and no reset email or social sign-in is sent.
- Existing cinematic intro, gallery, dashboard, navigation and original assets remain in the package.


## Hybrid mining and affiliate preview (2026-12-16)

- Mining view now contains an interactive local demo session with elapsed time, animated progress and simulated hashrate. It is explicitly labelled as a simulation; it does not use device compute, contact a node, mine a blockchain or accrue PXS.
- Rewards view now describes the proposed hybrid structure: daily base credits, participation bonuses and qualified referral rewards. Reward rates and qualification policy remain unconfigured pending owner approval.
- Added an Invite & Earn affiliate view with a clearly marked placeholder URL, referral qualification flow and commission ledger preview. The placeholder is not a functioning invitation link.
- Analytics is labelled as a Hash Data Dashboard and separates network hashrate, personal hashrate, active nodes and accumulated hash data. No live telemetry is connected.
- Mining credits, referral credits and claimable tokens must remain separate ledger categories when Supabase is integrated. Pre-launch credits are off-chain records, not issued or tradable tokens.
- This remains a frontend-only preview. Supabase authentication, server-side reward calculations, referral attribution, anti-abuse checks, real node telemetry and token distribution have not been implemented.


## Supabase hybrid participation foundation (v9)

See `docs/setup/SUPABASE-SETUP.md` for the migration, auth configuration, Edge Function deployment and launch prerequisites. Supabase configuration is intentionally blank; no secrets are included. The reward policy defaults to disabled and zero rates. Participation credits remain off-chain and separate from PXS token distribution.


## v10 — v5 reference integration
- Added the supplied PAX SILICA concept whitepaper as `PAX_SILICA_WHITEPAPER.md` and a responsive `whitepaper.html` page linked from the Ecosystem view.
- Kept the approved v9 frontend and hybrid participation architecture.
- Did not merge the separate v5 standalone mining UI, localStorage PXS reward logic, alternate Supabase schema, Cloudflare proxy, or sample Merkle airdrop contract because they are not production-safe integrations and do not match the approved architecture.
- See `docs/history/V5-REFERENCE-REVIEW.md` for the source review and remaining work.


## Supabase A/B integration + Cloudflare Pages

- **Project A — Pxs-Users** (`erwampzcvcsmftfqjwyi`) is the only browser Supabase Auth client. Login, registration, password reset and session management stay in A.
- **Project B — PXS-Rewards-Engine** (`marhvonpjcovnfhhvisk`) owns reward profiles, participation sessions, daily claims, referrals and the reward ledger.
- The browser sends the signed-in A access token to B's `pxs-rewards-api` Edge Function. B validates that token against A's Auth endpoint, derives the user ID from the verified response, and performs reward RPCs using B's server-side service-role key.
- Browser configuration contains only A and B publishable keys. Never put either project's service-role key, database password or wallet private key in frontend files.
- Dashboard reads and reward actions use B's API: `dashboard`, `start`, `complete` and `claim_daily`. Do not call B reward tables or service-role RPCs directly from the browser.
- B's reward tables intentionally have RLS enabled without client policies and are service-role-only. Do not add broad authenticated table policies as a workaround.
- B's Edge Function currently uses custom A-token verification and is deployed with `verify_jwt=false`; do not switch that flag without changing the authentication design and testing it.
- Reward policy remains disabled with zero rates. These actions are server-timed participation credits, not Proof-of-Work mining and not ERC-20 token issuance.
- Cloudflare Pages build command: `npm run build`; output directory: `dist`. Run checks with `npm test`.
- Before public launch, restrict the Edge Function CORS origins to the deployed site, add rate limiting/abuse controls, and complete end-to-end tests. The dashboard does not connect a wallet, execute transfers, or prove real mining work.

The already-applied A/B database schema and Edge Function are not to be replaced by the older single-project v9 setup migration. Do not blindly rerun the historical SQL patches.


## Verified deployment status (2026-12-16)

This section supersedes older preview-only and "configuration intentionally blank" statements above.

- The production site is deployed at https://pxs-innovation-frontend-git.pages.dev. The Cloudflare Pages build uses `npm run build` and publishes `dist/`.
- Authentication is integrated with Supabase Project A (`erwampzcvcsmftfqjwyi`). Project B (`marhvonpjcovnfhhvisk`) provides the server-side rewards API. The browser contains publishable keys only.
- The production frontend and PR preview were visually checked on mobile. Public routes, login/register/forgot-password modes, and dashboard navigation rendered. This does not replace a signed-in end-to-end test with a real account.
- Project B's `pxs-rewards-api` has custom verification of Project A access tokens, exact-origin CORS, referral synchronization and per-user/action rate limiting. The function is deployed separately from this repository's Cloudflare Pages build.
- Reward policies remain disabled with zero rates. Participation credits are server-timed off-chain credits, not Proof-of-Work and not ERC-20 PXS token issuance.
- Email delivery is not production-ready: no verified sending domain/Resend SMTP configuration was present during the latest audit, and Supabase Auth logs showed email rate-limit errors.
- Wallet connection, transfers, swaps, live node telemetry, actual blockchain mining and token distribution are not active.
- PR #3 contains backend hardening and setup documentation; it does not change the visible frontend. It remains a draft until authenticated end-to-end testing and review are complete.


## v11 — Tasks & Earn and mining interaction hardening (2026-12-18)

- Added the Tasks & Earn Center to desktop, sidebar and mobile navigation.
- Added a server-checked PXS basics quiz and an administrator-reviewed community feedback task.
- Added service-role-only task catalogue/submission tables, RLS, idempotent per-user submissions, protected task APIs, admin review actions and audit records.
- Task reward amounts are zero by default. The global reward policy remains disabled and all rates/caps remain zero; task completion does not issue PXS_CREDIT or PXS_TOKEN at this stage.
- Removed the old local mining simulation controls from the real mining page. The real participation action uses the server-issued SHA-256 challenge and browser worker. It is proof-of-work participation, not consensus-network mining or ERC-20 token mining.
- Added immediate loading/error feedback and retry behavior to Start Mining.
- Reordered dashboard scripts so the authenticated PXS actions initialize before the additive navigation layer.
- Corrected the mobile navigation to fit the seven destinations.
- Rewards API deployed to Project B as active version 11. The custom A-issued access-token verification and verify_jwt=false configuration are retained.
- Live Supabase verification confirms the task tables, seeded tasks and disabled zero-value reward policy. Authenticated task submission and mining still require a signed-in browser test.


## v12 — EIP-191 wallet ownership binding (2026-12-18)

- Added origin-bound, five-minute, single-use wallet challenges to the rewards API.
- Added server-side EIP-191 signature recovery with pinned ethers v6 dependency.
- Added atomic challenge consumption, global wallet uniqueness, primary-wallet handling and audit records.
- Wallet tables and challenges remain service-role-only with forced RLS; browser code never accesses them directly.
- Wallet connection now requests a signature to prove ownership. It does not submit transactions or token approvals.
- Production airdrop remains disabled pending the verified mainnet PXS token and distributor addresses, approved allocation policy, immutable snapshot and funded Merkle root.

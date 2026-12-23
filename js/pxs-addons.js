/* PXS additive frontend improvements.
   The original overview DOM and styles are preserved. This file adds separate
   views that reuse the original visual system and clearly label disconnected data. */
(() => {
  'use strict';

  // Local HTML-escaping helper; the dashboard's copy is private to its own script.
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  const main = document.querySelector('.main-content');
  const heading = document.querySelector('.page-heading');
  if (!main || !heading) return;

  const originalOverviewSections = Array.from(main.querySelectorAll(
    '.hero-panel, .section-head, .stats-grid, .quick-actions, .content-grid, .transactions, .footer-note'
  ));
  const pageHost = document.createElement('div');
  pageHost.id = 'pxsAdditionalPage';
  pageHost.hidden = true;
  heading.insertAdjacentElement('afterend', pageHost);

  const pageInfo = {
    overview: ['Your innovation hub.', 'A unified view of your PXS participation and account activity.'],
    mining: ['Proof-of-work participation.', 'Complete a server-verified browser challenge; this does not mine PXS tokens.'],
    tasks: ['Tasks & earn.', 'Complete verified PXS learning and community tasks.'],
    nodes: ['PXS nodes.', 'Review node information and deployment availability.'],
    rewards: ['Reward center.', 'Review your daily base, participation and referral reward categories.'],
    affiliate: ['Invite & earn.', 'Share your invitation link and review qualified referral activity.'],
    wallet: ['PXS Innovation Wallet.', 'A dedicated premium wallet with live market references and locked transaction features.'],
    swap: ['PXS swap.', 'Review the swap interface; token exchange is not connected.'],
    market: ['Pax Silica ecosystem.', 'Explore the PXS ecosystem interface and availability status.'],
    analytics: ['Analytics dashboard.', 'Review hashrate, node activity and participation data when verified telemetry is connected.'],
    settings: ['Account settings.', 'Manage preview preferences and review account options.'],
    admin: ['Owner administration.', 'Review referral registrations and protected reward controls.']
  };

  const icon = (name, alt = '') => `<img src="assets/icons/${name}.svg" alt="${alt}" aria-hidden="${alt ? 'false' : 'true'}">`;
  const panelHead = (eyebrow, title, tag = 'PREVIEW') => `
    <div class="panel-head"><div><span class="eyebrow">${eyebrow}</span><h3>${title}</h3></div><span class="tag tag-muted">${tag}</span></div>`;
  const stat = (label, value, note, iconText = '◇') => `
    <article class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon">${iconText}</span></div>
    <div class="stat-value">${value}</div><div class="stat-foot"><span class="muted">${note}</span></div></article>`;
  const empty = (title, description, symbol = '↔') => `
    <div class="empty-state"><div class="empty-symbol">${symbol}</div><b>${title}</b><span>${description}</span></div>`;

  const views = {
    tasks: () => `
      <section class="pxs-addon-stack">
        <article class="panel pxs-task-intro">
          ${panelHead('PXS COMMUNITY PROGRAM', 'Tasks & Earn Center', 'PRE-AIRDROP')}
          <p class="pxs-body-copy">Complete learning and community tasks while the PXS airdrop is pending. Verified quizzes and approved feedback can earn Community Points during the active 90-day program. Real PXS_CREDIT and PXS_TOKEN issuance remains disabled.</p>
          <div class="pxs-task-shortcuts"><button class="outline-btn" type="button" data-page="mining">Open proof-of-work session</button><button class="outline-btn" type="button" data-page="affiliate">Invite friends</button></div>
        </article>
        <div id="pxsTasksList" class="pxs-addon-stack"><div class="empty-state"><b>Loading tasks…</b><span>Checking task availability.</span></div></div>
      </section>`,
    mining: () => `
      <section class="pxs-addon-stack">
        <article class="panel pxs-addon-feature">
          ${panelHead('PXS PROOF-OF-WORK', 'Browser proof-of-work session', 'SHA-256 · PRE-LAUNCH')}
          <div class="pxs-mining-status"><div><span class="eyebrow">PARTICIPATION STATUS</span><h2 id="pxsMiningStatus">Ready to participate</h2><p>A browser worker solves a server-issued SHA-256 challenge. The server independently verifies the submitted proof.</p></div><span class="status-warn"><i></i> OFF-CHAIN CREDITS</span></div>
          <div class="pxs-mining-center"><div class="pxs-progress-ring" id="pxsMiningRing"><span id="pxsMiningProgress">PoW</span></div><b id="pxsProofStatus">No active proof</b><small id="pxsMiningHint">Start a participation session to receive a unique challenge. Keep the session open for at least five minutes.</small></div>
          <div class="pxs-addon-metrics"><div><span>LOCAL HASHRATE</span><b id="pxsHashrate">—</b></div><div><span>SESSION TIME</span><b id="pxsDemoTime">—</b></div><div><span>POINT RATE</span><b id="pxsRewardRate">Program inactive</b></div></div>
          <button class="primary-btn pxs-addon-full" id="pxsMiningToggle" data-action="participation-start" type="button">Start participation</button>
          <button class="text-btn pxs-mining-cancel" id="pxsCancelMining" data-action="participation-cancel" type="button" hidden>Cancel session</button>
          <button class="text-btn" type="button" data-page="rewards">Open Community Points →</button>
          <p class="pxs-disclaimer">The browser computes a SHA-256 participation proof that the server verifies. Hashrate is local telemetry, not a consensus-network statistic. Community Points are separate from PXS_CREDIT and PXS_TOKEN; no real token is issued.</p>
        </article>
        <div class="content-grid">
          <article class="panel">${panelHead('HYBRID REWARD MODEL', 'How free participation is planned', 'POLICY PENDING')}<div class="pxs-info-row"><span>Daily base credit</span><b>Rate pending</b></div><div class="pxs-info-row"><span>Participation bonus</span><b>Rules pending</b></div><div class="pxs-info-row"><span>Invite commission</span><b>Qualified referrals</b></div><button class="text-btn" data-page="rewards" type="button">Review reward model <span>→</span></button></article>
          <article class="panel">${panelHead('INVITE & EARN', 'Grow the PXS community', 'REFERRAL TRACKING LIVE')}<p class="pxs-body-copy">Referral links and registration attribution are connected. Invitations enter the owner review queue; commission credits remain disabled until the PXS reward policy is approved.</p><button class="text-btn" data-page="affiliate" type="button">Open affiliate center <span>→</span></button></article>
        </div>
      </section>`,

    nodes: () => `
      <section class="pxs-addon-stack">
        <div class="stats-grid">${stat('ACCOUNT NODE', '<span id="pxsNodeCount">0 / 01</span>', 'Registered node count', '◇')}${stat('NODE STATUS', '<span id="pxsNodeStatus">No active nodes</span>', 'Verified registry status', '⌁')}${stat('PARTICIPATION', '—', 'No proof-of-work metric', '◷')}${stat('NETWORK', 'Pre-launch', 'No consensus network', '◎')}</div>
        <article class="panel">${panelHead('PXS INFRASTRUCTURE', 'Node overview', 'PRE-LAUNCH')}<div class="pxs-node-hero"><div class="node-visual"><div class="node-ring"></div><img src="assets/logos/pxs-cube.webp" alt="PXS cube"></div><div><h3>Node deployment pending</h3><p class="pxs-body-copy">The node interface is prepared as a frontend preview. Connection, node assignment and telemetry are not configured.</p><span class="status-warn"><i></i> Not active</span></div></div><div class="pxs-addon-divider"></div><div class="pxs-info-row"><span>Node identifier</span><b>Not assigned</b></div><div class="pxs-info-row"><span>Node endpoint</span><b>Not configured</b></div><div class="pxs-info-row"><span>Last heartbeat</span><b>Unavailable</b></div></article>
        <article class="panel">${panelHead('NODE INTEREST', 'Register interest', 'NO NODE YET')}<p class="pxs-body-copy">Tell us you want to run a node. This records interest only; it does not assign a node or give any reward.</p><button class="primary-btn" type="button" data-action="node-interest">Register node interest</button><p id="pxsNodeInterestStatus" class="pxs-body-copy" aria-live="polite"></p></article>
        <article class="panel">${panelHead('NODE ACTIVITY', 'Activity history', 'REGISTRY')}<div id="pxsNodeActivity">${empty('No node activity yet', 'A trusted node agent is not deployed.', '⌁')}</div></article>
      </section>`,

    rewards: () => `
      <section class="pxs-addon-stack">
        <div class="stats-grid">
          ${stat('COMMUNITY POINT BALANCE', '<span id="pxsDemoBalance">—</span>', 'Community Points', '✧')}
          ${stat('EARNED TODAY', '<span id="pxsDemoToday">—</span>', 'Shared 200-point daily cap', '▦')}
          ${stat('QUALIFIED REFERRALS', '—', 'Manually reviewed invitations', '↗')}
          ${stat('REAL PXS TOKENS', '0.00', 'No token distributions during this points program', '◇')}
        </div>
        <article class="panel">
          ${panelHead('90-DAY COMMUNITY PROGRAM', 'Community Points', 'SEPARATE FROM PXS')}
          <div class="pxs-info-row"><span>Program status</span><b id="pxsDemoProgramStatus">Checking status…</b></div>
          <div class="pxs-info-row"><span>Time remaining</span><b id="pxsDemoCountdown">—</b></div>
          <div class="pxs-info-row"><span>Daily claim</span><b>10 points</b></div>
          <div class="pxs-info-row"><span>Verified participation</span><b>1 point per full minute</b></div>
          <div class="pxs-info-row"><span>Qualified referral</span><b>100 points</b></div>
          <div class="pxs-info-row"><span>Knowledge quiz</span><b>25 points</b></div>
          <div class="pxs-info-row"><span>Approved feedback</span><b>50 points</b></div>
          <div class="pxs-info-row"><span>Daily maximum</span><b>200 points</b></div>
          <p class="pxs-disclaimer">Community Points have no monetary value. They are not PXS_CREDIT or PXS_TOKEN, cannot be transferred or withdrawn, and will not automatically convert at launch. Real token distribution remains disabled.</p>
        </article>
        <article class="panel">
          ${panelHead('DAILY POINTS CLAIM', 'Daily Community Points Claim', 'ONE CLAIM PER UTC DAY')}
          <p class="pxs-body-copy" id="pxsDemoClaimStatus">The 90-day Community Points program is not active yet.</p>
          <button class="primary-btn pxs-addon-full" data-action="demo-claim-daily" type="button" disabled id="pxsDemoClaimButton">Daily points claim unavailable</button>
        </article>
        <article class="panel transactions">
          ${panelHead('POINTS ACTIVITY', 'Community Points history', 'POINTS LEDGER')}
          <div id="pxsDemoLedger">${empty('No points earned yet', 'Verified activities will appear here when the program is active.', '✧')}</div>
        </article>
      </section>`,
 
    affiliate: () => `
      <section class="pxs-addon-stack">
        <div class="stats-grid" data-referral-stat>
          ${stat('INVITED MEMBERS', '—', 'Registered invitations', '♧')}
          ${stat('QUALIFIED REFERRALS', '—', 'Admin-qualified only', '✓')}
          ${stat('POINTS PER REFERRAL', '100', 'After verified qualification', '↗')}
          ${stat('YOUR COMMUNITY POINTS', '<span id="pxsDemoReferralBalance">—</span>', 'Separate Community Points', '✧')}
        </div>
        <article class="panel">
          ${panelHead('YOUR INVITATION', 'Invite people to PXS', 'REFERRAL TRACKING')}
          <p class="pxs-body-copy">Share your personal invitation link with people who genuinely want to test PXS. A referral earns Community Points only after administrator qualification and only if it was created during the active program.</p>
          <div class="pxs-referral-link"><code id="pxsReferralLink">Sign in to load your referral link</code><button class="outline-btn" type="button" data-action="copy-referral">Copy link</button></div>
          <p class="pxs-disclaimer">No multi-level commissions. Self-referrals, duplicate accounts and suspicious invitations are not eligible. No PXS token is issued.</p>
        </article>
        <article class="panel">
          ${panelHead('REFERRAL MILESTONES', 'Community recognition', 'NON-MONETARY')}
          <div class="pxs-info-row"><span>1 qualified referral</span><b>100 points</b></div>
          <div class="pxs-info-row"><span>5 qualified referrals</span><b>Community Builder recognition planned</b></div>
          <div class="pxs-info-row"><span>10 qualified referrals</span><b>Founding Ambassador recognition planned</b></div>
          <div class="pxs-info-row"><span>25 qualified referrals</span><b>Special community status planned</b></div>
          <p class="pxs-disclaimer">Recognition milestones are profile acknowledgements, not token allocations or guaranteed financial benefits.</p>
        </article>
        <article class="panel">${panelHead('REFERRAL ACTIVITY', 'Your invitation history', 'SUPABASE')}<div id="pxsReferralActivity">${empty('No referrals yet', 'Invitations will appear here after registration.', '♧')}</div></article>
      </section>`,
 
    wallet: () => `
<section class="pxs-wallet-app pxs-wallet-assets-only" aria-label="PXS Wallet market assets">
<div class="pxs-wallet-view" data-wallet-panel="overview" role="tabpanel">
<header class="pxs-wallet-hero"><img class="pxs-wallet-hero-coin" src="assets/wallet/pxs-hero-coin.webp" alt="" aria-hidden="true" decoding="async"><div class="pxs-wallet-brand"><img src="assets/logos/pxs-cube.webp" alt=""><span><b>PXS INNOVATION</b><small>WALLET / DIGITAL ASSET SUITE</small></span><i>● MARKET DATA</i></div><div class="pxs-wallet-hero-copy"><small>YOUR ASSETS. YOUR FUTURE.</small><h2>One wallet.<br><em>Infinite possibility.</em></h2><p>A premium home for your PXS account and digital-asset market references. Transaction services are being prepared.</p></div><footer>SECURE MEMBER EXPERIENCE <span>DESIGNED BY PXS INNOVATION</span></footer><div class="pxs-wallet-quick-actions" aria-label="Wallet actions"><button type="button" data-action="send"><span>↗</span>Send</button><button type="button" data-action="receive"><span>↓</span>Receive</button><button type="button" data-action="scan-info"><span>▦</span>Scan</button><button type="button" data-action="stake-info"><span>⌁</span>Stake</button><button type="button" data-action="trade-info"><span>♧</span>Trade</button><button type="button" data-action="swap-info"><span>⇄</span>Swap</button><button type="button" data-action="buy-info"><span>＋</span>Buy</button><button type="button" data-action="card-info"><span>▤</span>Card</button></div></header>
<section class="pxs-wallet-coming-soon"><strong>Wallet Features Available Soon</strong><div><span>◇ Cross-Chain Bridging</span><span>♙ Hardware Security</span><span>↗ PXS Yield</span><span>▤ Multi-Asset Staking</span></div></section>
<section class="pxs-commodity-market" aria-label="Live commodities and precious metals">
<header><div><small>MARKET REFERENCES</small><h3>COMMODITIES &amp; DIGITAL ASSETS</h3><p>Live market indices &amp; benchmarks</p></div><span id="pxsCommodityStatus">Connecting feed…</span></header><h4 class="pxs-market-subheading">Commodities Futures</h4>
<div class="pxs-commodity-grid" id="pxsCommodityAssets">
<article class="pxs-commodity-card" data-commodity="CL=F"><div><b><img src="assets/wallet/pxs-oil-barrel.webp" alt="WTI Crude Oil" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>WTI Crude Oil</strong><small>USD / barrel</small></span></div><strong class="pxs-commodity-price">Loading…</strong><i class="pxs-commodity-change">—</i></article>
<article class="pxs-commodity-card" data-commodity="BZ=F"><div><b><img src="assets/wallet/pxs-oil-platform.webp" alt="Brent Crude Oil" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>Brent Crude Oil</strong><small>USD / barrel</small></span></div><strong class="pxs-commodity-price">Loading…</strong><i class="pxs-commodity-change">—</i></article>
<article class="pxs-commodity-card" data-commodity="GC=F"><div><b><img src="assets/wallet/pxs-gold.webp" alt="" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>Gold</strong><small>USD / troy oz</small></span></div><strong class="pxs-commodity-price">Loading…</strong><i class="pxs-commodity-change">—</i></article>
<article class="pxs-commodity-card" data-commodity="SI=F"><div><b><img src="assets/wallet/pxs-silver-1.webp" alt="" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>Silver</strong><small>USD / troy oz</small></span></div><strong class="pxs-commodity-price">Loading…</strong><i class="pxs-commodity-change">—</i></article>
<article class="pxs-commodity-card" data-commodity="PL=F"><div><b><img src="assets/wallet/pxs-silver-1.webp" alt="Platinum" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>Platinum</strong><small>USD / troy oz</small></span></div><strong class="pxs-commodity-price">Loading…</strong><i class="pxs-commodity-change">—</i></article>
<article class="pxs-commodity-card" data-commodity="PA=F"><div><b><img src="assets/wallet/pxs-silver-2.webp" alt="Palladium" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>Palladium</strong><small>USD / troy oz</small></span></div><strong class="pxs-commodity-price">Loading…</strong><i class="pxs-commodity-change">—</i></article>
<article class="pxs-commodity-card" data-commodity="RH"><div><b><img src="assets/wallet/pxs-silver-3.webp" alt="Rhodium" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>Rhodium</strong><small>Last Kitco bid · Dec 20, 2026 · USD / troy oz</small><a class="pxs-commodity-source" href="https://www.kitco.com/charts/rhodium" target="_blank" rel="noopener noreferrer">Open Kitco dealer quote ↗</a></span></div><strong class="pxs-commodity-price" title="Last published Kitco bid on December 20, 2026">$7,950.00</strong><i class="pxs-commodity-change pxs-neutral">DEALER QUOTE · DEC 20</i></article>
</div><footer>Yahoo Finance public chart feed · exchange delays may apply. Rhodium shows the last published Kitco dealer bid, not a continuous exchange feed. <span id="pxsCommodityUpdated">Waiting for first update</span></footer>
</section>
<section class="pxs-wallet-market"><header><div><small>DIGITAL ASSET REFERENCES</small><h3>Digital Assets</h3></div><span id="pxsMarketStatus">Connecting…</span></header><div class="pxs-launch-countdown"><small>PXS LAUNCH COUNTDOWN</small><div class="pxs-countdown-grid" id="pxsLaunchCountdown"><span><b>--</b><em>Days</em></span><span><b>--</b><em>Hours</em></span><span><b>--</b><em>Min</em></span><span><b>--</b><em>Sec</em></span></div><p id="pxsLaunchNote">Launch date to be announced</p></div><div id="pxsWalletMarketAssets"><div class="pxs-market-row pxs-token-row"><b><img src="assets/logos/pxs-token-coin.webp" alt="" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>PXS Token</strong><small>PXS · Pre-launch</small></span><strong>$0.00</strong><i class="pxs-neutral">LAUNCH SOON</i></div><div id="pxsCryptoRows"><div class="pxs-market-row"><b><img src="assets/wallet/pxs-usdt.webp" alt="" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>Tether</strong><small>USDT · Stablecoin</small></span><strong>$1.00</strong><i>PEG REF.</i></div></div></div><footer>Crypto: public exchange spot tickers · <span id="pxsMarketUpdated">Waiting for first update</span></footer></section>
<div class="pxs-wallet-bottom"><article><small>ASSET SECURITY</small><h3>Ownership &amp; connection</h3><p>Your linked wallet is associated with your signed-in PXS account after an EIP-191 signature verifies control of the address. This signature does not authorize transactions or move funds. It does not establish token ownership or airdrop eligibility.</p><div>Detected EVM address <b id="pxsEvmWalletAddressSummary">Not linked</b></div></article><article><small>ACTIVITY</small><h3>Recent transactions</h3><div class="pxs-wallet-empty">◇<b>No transactions yet</b><span>On-chain transaction history is not connected.</span></div></article></div>
<section class="pxs-antimatter" aria-labelledby="pxsAntimatterTitle"><header><small>REFERENCE ESTIMATE · NOT A MARKET QUOTE</small><h3 id="pxsAntimatterTitle">ANTI-MATTER</h3></header><div class="pxs-anti-price"><b>$62.5 trillion</b><span>per gram · 1999 estimate</span></div><p>Antimatter is not traded on any exchange, so it has no live price. Estimates depend on assumptions about production cost and are revised as technology changes.</p><div class="pxs-anti-grid"><div><h4>What it is</h4><p>Antimatter is the mirror image of ordinary matter. Antiparticles have the same mass as their partners but opposite charge.</p></div><div><h4>Why it costs so much</h4><p>Only tiny amounts are made, mainly at particle accelerators such as CERN. Producing a gram would take an enormous amount of energy and time.</p></div><div><h4>Research purpose</h4><p>Experiments test whether matter and antimatter behave identically, which helps explain why the universe is made mostly of matter.</p></div><div><h4>Mission</h4><p>Share accurate science about antimatter and separate facts from hype.</p></div></div><p class="pxs-anti-note"><b>AI:</b> no proven link between antimatter and artificial intelligence exists. Any future benefit would be speculative, so treat it as research interest only. This is not a PXS asset, token or investment.</p></section>
      <p class="pxs-wallet-disclaimer">Market prices are public exchange reference data, not balances, offers, investment advice, or executable quotes. USDT is shown at its $1.00 peg reference and may trade above or below that value. PXS_CREDIT is separate from PXS tokens. No transfers, swaps, trades, or staking are currently enabled.</p>
</div>
</section>`,
    swap: () => `
      <section class="pxs-addon-stack">
        <article class="panel">${panelHead('TOKEN EXCHANGE', 'Swap preview', 'NOT CONNECTED')}<div class="pxs-swap-form"><label>From<div class="pxs-swap-field"><input type="number" min="0" step="any" placeholder="0.00" aria-label="Amount to swap"><b>PXS</b></div></label><button class="pxs-swap-switch" type="button" aria-label="Swap direction" data-action="swap-direction">⇅</button><label>To<div class="pxs-swap-field"><input type="text" value="—" aria-label="Receiving token" disabled><b>Unavailable</b></div></label><div class="pxs-info-row"><span>Exchange rate</span><b>Not available</b></div><div class="pxs-info-row"><span>Network fee</span><b>Not available</b></div><button class="primary-btn pxs-addon-full" data-action="swap-info" type="button">Preview swap</button><p class="pxs-disclaimer">This is a visual preview only. No exchange quote, liquidity pool, wallet or transaction service is connected.</p></div></article>
      </section>`,

    market: () => `
      <section class="pxs-addon-stack">
        <article class="hero-panel pxs-ecosystem-hero"><div class="hero-copy"><div class="hero-label"><span class="pulse"></span> PAX SILICA ECOSYSTEM</div><h2>PXS Innovation.<br><span>Connected ideas.</span></h2><p>Explore the PXS interface concept and its planned areas of participation.</p></div><div class="hero-art"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="planet"></div><img src="assets/logos/pxs-cube.webp" class="hero-cube" alt="PXS cube"></div><div class="hero-bottom"><span>PXS INNOVATION TOKEN</span><span>ECOSYSTEM PREVIEW</span></div></article>
        <div class="content-grid">
          <article class="panel">${panelHead('TOKEN INFORMATION', 'PXS token', 'PREVIEW')}<div class="pxs-info-row"><span>Token balance</span><b>Not connected</b></div><div class="pxs-info-row"><span>Market price</span><b>Unavailable</b></div><div class="pxs-info-row"><span>Market data</span><b>Not connected</b></div></article>
          <article class="panel">${panelHead('NETWORK INFORMATION', 'Network status', 'NOT DEPLOYED')}<p class="pxs-body-copy">Blockchain network details, token contract information and market data have not been connected to this prototype.</p></article>
        </div>
        <article class="panel">${panelHead('ECOSYSTEM AREAS', 'Explore PXS', 'INTERFACE PREVIEW')}<div class="pxs-ecosystem-grid"><button data-page="mining" type="button">${icon('pickaxe')}<b>Proof of work</b><small>Server-verified participation</small></button><button data-page="wallet" type="button">${icon('wallet')}<b>Wallet</b><small>Token interface</small></button><button data-page="rewards" type="button">${icon('gift')}<b>Rewards</b><small>Reward history</small></button><button data-page="analytics" type="button">${icon('analytics')}<b>Analytics</b><small>Network metrics</small></button></div></article>
        <article class="panel">${panelHead('STRATEGY & RESEARCH', 'PAX SILICA concept paper', 'CONCEPT DOCUMENT')}<p class="pxs-body-copy">Read the supplied proposal covering strategic resources, advanced manufacturing, digital trade, financial infrastructure, governance, and risk.</p><a class="primary-btn pxs-modal-link" href="whitepaper.html">Read ecosystem concept paper <span aria-hidden="true">→</span></a><p class="pxs-disclaimer">The concept paper is a proposal only. It does not imply endorsement or authorization by the international Pax Silica initiative, governments, regulators, or institutions.</p></article>
      </section>`,

    analytics: () => `
      <section class="pxs-addon-stack">
        <div class="stats-grid">${stat('NETWORK HASHRATE', '—', 'No live node telemetry', '▥')}${stat('PERSONAL HASHRATE', '—', 'No verified user data', '◇')}${stat('ACTIVE NODES', '—', 'Not connected', '◎')}${stat('ACCUMULATED HASH DATA', '—', 'No verified contribution data', '✧')}</div>
        <article class="panel">${panelHead('NETWORK OVERVIEW', 'Participation analytics', 'NO LIVE DATA')}<div class="pxs-chart-placeholder">${empty('Analytics not connected', 'Charts will populate when verified network metrics are available.', '▥')}</div><p class="pxs-disclaimer">Charts and network metrics from the original overview are illustrative and must not be interpreted as live activity.</p></article>
        <article class="panel">${panelHead('REPORTS', 'Activity reports', 'EMPTY')}${empty('No reports available', 'Account and network reports will appear here when a data source is connected.', '▤')}</article>
      </section>`,

    settings: () => {
      const authConfigured = Boolean(window.PXSAuth?.configured);
      const accountEmail = window.PXSApp?.email || "";
      return `
      <section class="pxs-addon-stack">
        <article class="panel">${panelHead('ACCOUNT', authConfigured ? 'Account access' : 'Sign-in setup', authConfigured ? 'SUPABASE AUTH' : 'NOT CONFIGURED')}<div class="pxs-profile-row"><div class="pxs-avatar">P</div><div><b>${escapeHtml(accountEmail || (authConfigured ? 'PXS account' : 'PXS preview account'))}</b><small>${authConfigured ? 'Supabase email/password authentication is configured.' : 'Supabase authentication is not configured.'}</small></div><a class="outline-btn pxs-small-btn" href="login.html">${authConfigured ? 'Account access' : 'Open sign in'}</a></div></article>
        <article class="panel">${panelHead('PREFERENCES', 'Interface settings', 'LOCAL ONLY')}<div class="pxs-setting-row"><div><b>Compact information</b><small>Use a tighter display for dashboard cards.</small></div><button class="pxs-switch" type="button" data-toggle="compact" aria-pressed="false" aria-label="Toggle compact information"><span></span></button></div><div class="pxs-setting-row"><div><b>Reduce visual motion</b><small>Reduce decorative transitions in this browser.</small></div><button class="pxs-switch" type="button" data-toggle="motion" aria-pressed="false" aria-label="Toggle reduced motion"><span></span></button></div><div class="pxs-setting-row"><div><b>Notification previews</b><small>Show local preview messages in this interface.</small></div><button class="pxs-switch is-on" type="button" data-toggle="notifications" aria-pressed="true" aria-label="Toggle notification previews"><span></span></button></div><p class="pxs-disclaimer">These preferences affect only this page preview; no account settings are saved to a server.</p></article>
        <article class="panel">${panelHead('SECURITY', 'Account security', authConfigured ? 'AUTH CONFIGURED' : 'NOT CONFIGURED')}<div class="pxs-info-row"><span>Sign-in provider</span><b>${authConfigured ? 'Supabase email/password' : 'Not configured'}</b></div><div class="pxs-info-row"><span>Two-factor authentication</span><b>Not configured</b></div><div class="pxs-info-row"><span>Wallet security</span><b>No wallet connected</b></div></article>
        <article class="panel">${panelHead('MORE PXS SECTIONS', 'Explore workspace', 'NAVIGATION')}<div class="pxs-ecosystem-grid"><button data-page="nodes" type="button">${icon('nodes')}<b>Nodes</b><small>Node overview</small></button><button data-page="rewards" type="button">${icon('gift')}<b>Rewards</b><small>Reward center</small></button><button data-page="affiliate" type="button">${icon('receive')}<b>Invite & earn</b><small>Referral center</small></button><button data-page="analytics" type="button">${icon('analytics')}<b>Analytics</b><small>Network metrics</small></button><button data-page="swap" type="button">${icon('swap')}<b>Swap</b><small>Exchange preview</small></button></div></article>
      </section>`;
    }
  };
  views.admin = () => `
    <section class="pxs-addon-stack pxs-admin-page">
      <article class="panel pxs-admin-hero">
        ${panelHead('RESTRICTED WORKSPACE', 'Owner administration', 'SERVER VERIFIED')}
        <p class="pxs-body-copy">Referral review and reward-policy visibility. Every decision is authenticated and recorded by the rewards service.</p>
        <div class="pxs-admin-warning"><b>Reward safety lock</b><span>PXS_CREDIT rewards are disabled. This screen cannot activate rates or send PXS_TOKEN.</span></div>
        <div class="pxs-admin-toolbar"><span id="pxsAdminStatus" role="status">Verifying administrator access…</span><button class="outline-btn" type="button" data-action="admin-refresh">Refresh data</button></div>
      </article>
      <section class="stats-grid" id="pxsAdminCounts">${stat('SYNCED PROFILES','—','Loading','◇')}${stat('REFERRALS','—','Loading','♧')}${stat('QUALIFIED','—','Loading','✓')}${stat('TOKEN LEDGER','—','Read-only count','◇')}</section>
      <article class="panel">${panelHead('REWARD POLICY', 'Current server settings', 'READ ONLY')}<div id="pxsAdminPolicy">${empty('Loading policy','Waiting for the protected rewards API.','◷')}</div></article>
      <article class="panel">${panelHead('MEMBER DIRECTORY', 'Member identity & badges', 'OWNER / ADMIN')}
        <p class="pxs-body-copy">Search the canonical member directory and manage Copper, Bronze, Silver, Gold and Diamond badges. Every badge change requires a reason and is recorded in the identity project audit log.</p>
        <label class="pxs-admin-member-search"><span>Search nickname, PXS UID or country</span><input class="pxs-input" id="pxsAdminMemberSearch" type="search" autocomplete="off" placeholder="Find a member…"></label>
        <div id="pxsAdminMembers">${empty('Loading members', 'The protected service is loading canonical member profiles.', '♙')}</div>
      </article>
      <article class="panel">${panelHead('REFERRAL REVIEW', 'Registered invitations', 'MANUAL REVIEW')}
        <div class="pxs-admin-filter"><label for="pxsAdminReferralFilter">Status filter</label><select id="pxsAdminReferralFilter"><option value="all">All referrals</option><option value="registered">Registered</option><option value="qualified">Qualified</option><option value="rejected">Rejected</option></select></div>
        <div id="pxsAdminReferrals">${empty('Loading referrals','The service will return records visible to authorized administrators.','♧')}</div>
      </article>
      <article class="panel">${panelHead('TASK OPERATIONS', 'Member task submissions', 'MANUAL REVIEW')}<div id="pxsAdminTaskSubmissions">${empty('Loading task submissions','Member feedback and manual tasks will appear here.','▤')}</div></article>
      <article class="panel">${panelHead('ACCOUNTABILITY', 'Recent admin audit', 'LATEST 20')}<div id="pxsAdminAudit">${empty('Loading audit history','Recent administrative decisions will appear here.','▤')}</div></article>
      <p class="pxs-disclaimer">Manual qualification changes referral status only. It does not issue PXS_CREDIT or PXS_TOKEN. Rejected and qualified records cannot be changed again through this panel.</p>
    </section>`;
  function syncNavigation(page) {
    const desktopTarget = {
      nodes: 'nodes',
      rewards: 'rewards',
      affiliate: 'rewards',
      swap: 'wallet',
      analytics: 'overview',
      settings: 'overview'
    }[page] || page;

    const mobileTarget = {
      nodes: 'mining',
      swap: 'wallet',
      rewards: 'rewards',
      affiliate: 'settings',
      analytics: 'settings',
      settings: 'settings'
    }[page] || page;

    document.querySelectorAll('[data-page]').forEach(el => {
      let targetPage = page;

      if (el.classList.contains('mobile-link')) {
        targetPage = mobileTarget;
      } else if (el.classList.contains('top-link')) {
        targetPage = desktopTarget;
      }

      const active = el.dataset.page === targetPage;
      el.classList.toggle('active', active);
      el.classList.toggle('selected', active);

      if (el.classList.contains('side-link') ||
          el.classList.contains('mobile-link') ||
          el.classList.contains('top-link')) {
        if (active) {
          el.setAttribute('aria-current', 'page');
        } else {
          el.removeAttribute('aria-current');
        }
      }
    });
  }

  let evmWalletState = { account: null, chainId: null, bound: false };
  window.PXSEvmWallet = evmWalletState;
  window.addEventListener('pxs-wallet-binding-status', event => {
    evmWalletState.bound = Boolean(event.detail?.current);
    updateEvmWalletPanel();
  });
  let evmWalletListenersBound = false;

  function updateEvmWalletPanel() {
    const status = document.getElementById('pxsEvmWalletStatus');
    const address = document.getElementById('pxsEvmWalletAddress');
    const chain = document.getElementById('pxsEvmWalletChain');
    const button = document.getElementById('pxsConnectWallet');
    if (!status || !address || !chain) return;
    status.textContent = evmWalletState.bound ? 'Ownership verified' : (evmWalletState.account ? 'Connected · not linked' : 'Not connected');
    address.textContent = evmWalletState.account || '—';
    chain.textContent = evmWalletState.chainId ? evmWalletState.chainId : '—';
    const addressSummary = document.getElementById('pxsEvmWalletAddressSummary');
    if (addressSummary) addressSummary.textContent = evmWalletState.bound ? evmWalletState.account : 'Not linked';
    if (button) button.textContent = evmWalletState.bound ? 'Wallet verified' : (evmWalletState.account ? 'Verify wallet ownership' : 'Connect EVM wallet');
  }

  function bindEvmWalletEvents(provider) {
    if (evmWalletListenersBound || typeof provider.on !== 'function') return;
    evmWalletListenersBound = true;
    provider.on('accountsChanged', accounts => {
      const account = Array.isArray(accounts) ? accounts[0] : null;
      evmWalletState.account = /^0x[a-fA-F0-9]{40}$/.test(account || '') ? account : null;
      evmWalletState.bound = false;
      window.PXSEvmWallet = evmWalletState;
      window.PXSApp?.loadWalletBindings?.().catch(() => {});
      updateEvmWalletPanel();
    });
    provider.on('chainChanged', chainId => {
      evmWalletState.chainId = /^0x[0-9a-fA-F]+$/.test(chainId || '') ? chainId : null;
      evmWalletState.bound = false;
      window.PXSEvmWallet = evmWalletState;
      window.PXSApp?.loadWalletBindings?.().catch(() => {});
      updateEvmWalletPanel();
    });
  }

  async function connectEvmWallet(button) {
    const provider = window.ethereum;
    if (!provider || typeof provider.request !== 'function') {
      informationModal('EVM wallet unavailable', 'No EIP-1193 wallet provider was detected in this browser. Install or open a compatible wallet browser, then try again.');
      return;
    }
    if (button) { button.disabled = true; button.textContent = 'Connecting…'; }
    try {
      const accounts = await provider.request({ method: 'eth_requestAccounts' });
      const chainId = await provider.request({ method: 'eth_chainId' });
      const account = Array.isArray(accounts) ? accounts[0] : null;
      if (!/^0x[a-fA-F0-9]{40}$/.test(account || '')) {
        throw new Error('The wallet did not return a valid EVM account address.');
      }
      if (!/^0x[0-9a-fA-F]+$/.test(chainId || '')) {
        throw new Error('The wallet did not return a valid EVM chain ID.');
      }
      evmWalletState = { account, chainId, bound: false };
      window.PXSEvmWallet = evmWalletState;
      bindEvmWalletEvents(provider);
      updateEvmWalletPanel();
      if (!window.PXSApp?.bindWallet) throw new Error('PXS wallet verification service is not ready. Reload and try again.');
      if (button) button.textContent = 'Sign ownership message…';
      await window.PXSApp.bindWallet(account, Number.parseInt(chainId, 16), provider);
      evmWalletState.bound = true;
      updateEvmWalletPanel();
      window.notify?.('Wallet ownership verified and linked to your PXS account. No transaction or gas fee was requested.');
    } catch (error) {
      const message = error?.code === 4001
        ? 'Wallet signature was declined. No wallet was linked.'
        : (error?.message || 'Wallet connection failed.');
      window.notify?.(message);
    } finally {
      if (button?.isConnected) button.disabled = false;
      updateEvmWalletPanel();
    }
  }

  let walletMarketTimer=null,walletMarketLoading=false;
  const walletMarketAssets=[{symbol:'BTC',pair:'BTCUSDT',name:'Bitcoin',icon:'assets/wallet/pxs-btc.webp'},{symbol:'BNB',pair:'BNBUSDT',name:'BNB',icon:'assets/wallet/pxs-bnb.webp'},{symbol:'SOL',pair:'SOLUSDT',name:'Solana',icon:'assets/wallet/pxs-sol.webp'},{symbol:'ETH',pair:'ETHUSDT',name:'Ethereum',icon:'assets/wallet/pxs-eth.webp'},{symbol:'CRO',pair:'CROUSDT',name:'Cronos',icon:'assets/wallet/pxs-cro.webp'}];
  const walletCommodityAssets=[{symbol:'CL=F',name:'WTI Crude Oil',unit:'USD / barrel'},{symbol:'BZ=F',name:'Brent Crude Oil',unit:'USD / barrel'},{symbol:'GC=F',name:'Gold',unit:'USD / troy oz'},{symbol:'SI=F',name:'Silver',unit:'USD / troy oz'},{symbol:'PL=F',name:'Platinum',unit:'USD / troy oz'},{symbol:'PA=F',name:'Palladium',unit:'USD / troy oz'}];
  function walletMoney(v){const n=Number(v);return Number.isFinite(n)?new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:n>=100?2:6}).format(n):'—';}
  async function loadWalletMarket(){
    if(walletMarketLoading||!document.querySelector('.pxs-wallet-app'))return;
    walletMarketLoading=true;
    const endpoint='https://pxs-market.innovation-token.workers.dev/market';
    try{
      const response=await fetch(endpoint,{headers:{Accept:'application/json'},cache:'no-store'});
      if(!response.ok)throw new Error('Market service returned '+response.status);
      const payload=await response.json();

      const cryptoHost=document.getElementById('pxsCryptoRows');
      const cryptoQuotes=new Map((payload.cryptoAssets||[]).map(q=>[q.symbol,q]));
      if(cryptoHost){
        const tether='<div class="pxs-market-row"><b><img src="assets/wallet/pxs-usdt.webp" alt="" width="32" height="32" loading="lazy" decoding="async"></b><span><strong>Tether</strong><small>USDT · Stablecoin</small></span><strong>$1.00</strong><i class="pxs-neutral">PEG REF.</i></div>';
        cryptoHost.innerHTML=tether+walletMarketAssets.map(asset=>{
          const quote=cryptoQuotes.get(asset.symbol);
          const price=Number(quote?.price);
          const change=Number(quote?.changePercent);
          if(!quote||!Number.isFinite(price)||price<=0){
            return '<div class="pxs-market-row"><b><img src="'+asset.icon+'" alt="" width="32" height="32"></b><span><strong>'+asset.name+'</strong><small>'+asset.symbol+' · Quote unavailable</small></span><strong>Unavailable</strong><i class="pxs-neutral">NO FEED</i></div>';
          }
          const up=Number.isFinite(change)&&change>=0;
          return '<div class="pxs-market-row"><b><img src="'+asset.icon+'" alt="" width="32" height="32"></b><span><strong>'+asset.name+'</strong><small>'+asset.symbol+' · '+(quote.source||'Exchange')+' spot reference</small></span><strong>'+walletMoney(price)+'</strong><i class="'+(up?'pxs-up':'pxs-down')+'">'+(Number.isFinite(change)?(up?'+':'')+change.toFixed(2)+'%':'CHANGE N/A')+'</i></div>';
        }).join('');
      }
      const cryptoCount=(payload.cryptoAssets||[]).filter(q=>Number.isFinite(Number(q.price))&&Number(q.price)>0).length;
      const cryptoStatus=document.getElementById('pxsMarketStatus');
      if(cryptoStatus)cryptoStatus.textContent=cryptoCount===walletMarketAssets.length?'LIVE · EXCHANGE FEED':'PARTIAL · '+cryptoCount+'/'+walletMarketAssets.length+' QUOTES';
      const cryptoUpdated=document.getElementById('pxsMarketUpdated');
      if(cryptoUpdated)cryptoUpdated.textContent='Checked '+new Date(payload.updatedAt||Date.now()).toLocaleTimeString();
      const commodityQuotes=new Map((payload.assets||[]).map(q=>[q.symbol,q]));
      let commodityCount=0;
      walletCommodityAssets.forEach(asset=>{
        const card=document.querySelector('[data-commodity="'+asset.symbol+'"]');
        if(!card)return;
        const quote=commodityQuotes.get(asset.symbol);
        const price=Number(quote?.price);
        const change=Number(quote?.changePercent);
        const priceEl=card.querySelector('.pxs-commodity-price');
        const changeEl=card.querySelector('.pxs-commodity-change');
        const unitEl=card.querySelector('small');
        if(quote&&Number.isFinite(price)&&price>0){
          commodityCount++;
          priceEl.textContent=walletMoney(price);
          if(Number.isFinite(change)){
            changeEl.textContent=(change>=0?'+':'')+change.toFixed(2)+'%';
            changeEl.className='pxs-commodity-change '+(change>=0?'pxs-up':'pxs-down');
          }else{
            changeEl.textContent='CHANGE N/A';
            changeEl.className='pxs-commodity-change pxs-neutral';
          }
          unitEl.textContent=asset.unit+' · '+(quote.exchange||'Yahoo Finance');
          if(quote.marketTime)card.dataset.marketTime=String(quote.marketTime);
        }else{
          priceEl.textContent='Unavailable';
          changeEl.textContent='NO QUOTE';
          changeEl.className='pxs-commodity-change pxs-neutral';
          unitEl.textContent=asset.unit+' · No verified quote';
        }
      });
      const commodityStatus=document.getElementById('pxsCommodityStatus');
      if(commodityStatus)commodityStatus.textContent=commodityCount===walletCommodityAssets.length?'FEED CONNECTED · MAY BE DELAYED':commodityCount?'PARTIAL FEED · '+commodityCount+'/'+walletCommodityAssets.length:'COMMODITY FEED UNAVAILABLE';
      const commodityUpdated=document.getElementById('pxsCommodityUpdated');
      if(commodityUpdated)commodityUpdated.textContent='Checked '+new Date(payload.updatedAt||Date.now()).toLocaleTimeString();
    }catch(error){
      const cryptoStatus=document.getElementById('pxsMarketStatus');
      if(cryptoStatus)cryptoStatus.textContent='MARKET FEED UNAVAILABLE';
      const commodityStatus=document.getElementById('pxsCommodityStatus');
      if(commodityStatus)commodityStatus.textContent='MARKET FEED UNAVAILABLE';
      document.querySelectorAll('#pxsCryptoRows .pxs-market-row').forEach(row=>{
        if(row.querySelector('i')?.textContent==='PEG REF.')return;
        const price=row.querySelector(':scope > strong:last-of-type');
        const change=row.querySelector('i');
        if(price)price.textContent='Unavailable';
        if(change){change.textContent='NO FEED';change.className='pxs-neutral';}
      });
      document.querySelectorAll('.pxs-commodity-card:not([data-commodity="RH"])').forEach(card=>{
        const price=card.querySelector('.pxs-commodity-price');
        const change=card.querySelector('.pxs-commodity-change');
        if(price)price.textContent='Unavailable';
        if(change){change.textContent='NO FEED';change.className='pxs-commodity-change pxs-neutral';}
      });
      const cryptoUpdated=document.getElementById('pxsMarketUpdated');
      if(cryptoUpdated)cryptoUpdated.textContent='Last check failed';
      const commodityUpdated=document.getElementById('pxsCommodityUpdated');
      if(commodityUpdated)commodityUpdated.textContent='Last check failed';
    }finally{
      walletMarketLoading=false;
    }
  }
  function setWalletTab(tab){const app=document.querySelector('.pxs-wallet-app');if(!app)return;const selected=app.querySelector('[data-wallet-panel="'+tab+'"]')?tab:'overview';app.querySelectorAll('[data-wallet-tab]').forEach(b=>{const active=b.dataset.walletTab===selected;b.classList.toggle('is-active',active);if(b.getAttribute('role')==='tab')b.setAttribute('aria-selected',String(active));});app.querySelectorAll('[data-wallet-panel]').forEach(p=>p.hidden=p.dataset.walletPanel!==selected);if(selected==='overview')loadWalletMarket();}
  // Set to the launch moment as an ISO string with timezone, e.g. '2027-03-01T00:00:00+08:00'. null = date to be announced.
  const PXS_LAUNCH_AT='2027-03-21T20:10:00+08:00';
  let launchCountdownTimer=null;
  function startLaunchCountdown(){
    if(launchCountdownTimer)clearInterval(launchCountdownTimer);
    const grid=document.getElementById('pxsLaunchCountdown');
    const note=document.getElementById('pxsLaunchNote');
    if(!grid)return;
    const target=PXS_LAUNCH_AT?Date.parse(PXS_LAUNCH_AT):NaN;
    if(!Number.isFinite(target)){if(note)note.textContent='Launch date to be announced';return;}
    const parts=grid.querySelectorAll('b');
    const tick=()=>{
      const left=Math.max(0,target-Date.now());
      const d=Math.floor(left/86400000),h=Math.floor(left/3600000)%24,m=Math.floor(left/60000)%60,sec=Math.floor(left/1000)%60;
      [d,h,m,sec].forEach((v,i)=>{if(parts[i])parts[i].textContent=String(v).padStart(2,'0');});
      if(note)note.textContent=left>0?'Countdown to PXS launch':'PXS launch window reached';
      if(left<=0&&launchCountdownTimer){clearInterval(launchCountdownTimer);launchCountdownTimer=null;}
    };
    tick();
    launchCountdownTimer=setInterval(tick,1000);
  }
  function startWalletMarket(){if(walletMarketTimer)clearInterval(walletMarketTimer);loadWalletMarket();startLaunchCountdown();walletMarketTimer=setInterval(()=>{if(document.querySelector(".pxs-wallet-app"))loadWalletMarket();else{clearInterval(walletMarketTimer);walletMarketTimer=null;}},12000);}
  // Plays the wallet intro clip each time the Wallet page is opened.
  // Muted, full-screen and self-closing at the end or after a short timeout.
  function playWalletIntro() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.querySelector('.pxs-wallet-intro')) return;
    const overlay = document.createElement('div');
    overlay.className = 'pxs-wallet-intro';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'PXS Wallet introduction');
    const video = document.createElement('video');
    video.src = '/assets/video/pxs-wallet-intro.mp4';
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('preload', 'auto');
    let timer = null;
    const close = () => {
      clearTimeout(timer);
      overlay.classList.add('is-closing');
      setTimeout(() => overlay.remove(), 350);
    };
    video.addEventListener('ended', close);
    video.addEventListener('error', close);
    overlay.append(video);
    document.body.append(overlay);
    timer = setTimeout(close, 9000);
    video.play().catch(close);
  }

  function renderPage(page) {
    const selected = pageInfo[page] ? page : 'overview';
    if (selected === 'admin' && !window.PXSApp?.isAdmin?.()) { if (typeof window.notify === 'function') window.notify('Owner administration access required.'); return; }
    const info = pageInfo[selected];
    document.getElementById('page-title').textContent = info[0];
    document.getElementById('page-subtitle').textContent = info[1];
    syncNavigation(selected);
    const overview = selected === 'overview';
    originalOverviewSections.forEach(section => { section.hidden = !overview; });
    pageHost.hidden = overview;
    pageHost.innerHTML = overview ? '' : (views[selected] ? views[selected]() : '');
    pageHost.dataset.page = selected;
    if (selected === 'wallet') { playWalletIntro(); updateEvmWalletPanel(); setWalletTab('overview'); startWalletMarket(); }
    window.PXSApp?.onPageRender(selected);
    main.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function showModal(title, body, footer = '') {
    closeModal();
    const wrap = document.createElement('div');
    wrap.className = 'pxs-modal-backdrop';
    wrap.id = 'pxsModalBackdrop';
    wrap.innerHTML = `<section class="pxs-modal" role="dialog" aria-modal="true" aria-labelledby="pxsModalTitle"><button class="pxs-modal-close" type="button" data-action="close-modal" aria-label="Close dialog">×</button><span class="eyebrow">PXS INNOVATION TOKEN</span><h2 id="pxsModalTitle">${title}</h2><div class="pxs-modal-body">${body}</div>${footer ? `<div class="pxs-modal-footer">${footer}</div>` : ''}</section>`;
    document.body.appendChild(wrap);
    wrap.querySelector('.pxs-modal-close').focus();
  }
  function closeModal() { document.getElementById('pxsModalBackdrop')?.remove(); }
  function informationModal(title, message) {
    const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    showModal(esc(title), `<p>${esc(message)}</p><p class="pxs-modal-note">Frontend preview only. No transaction or account operation has been performed.</p>`, '<button class="primary-btn" data-action="close-modal" type="button">Understood</button>');
  }

  function handleAction(action, actionEl = null) {
    switch (action) {
      case 'node-interest': window.PXSApp?.registerNodeInterest?.(); break;
      case 'send': informationModal('Send PXS', 'A wallet connection and verified transaction service are not configured. Sending tokens is unavailable.'); break;
      case 'receive': informationModal('Receive PXS', 'No wallet is connected, so there is no receiving address or QR code to display.'); break;
      case 'swap-info': informationModal('Swap unavailable', 'A token exchange service, price quote and connected wallet are not configured. No swap can be previewed or executed.'); break;
      case 'scan-info': informationModal('Scan', 'QR scanning is not enabled in this wallet preview.'); break;
      case 'stake-info': informationModal('Stake', 'Staking is not enabled. No yield or rewards are being offered through this wallet.'); break;
      case 'trade-info': informationModal('Trade', 'Trading services and execution are not enabled. Market references are for information only.'); break;
      case 'buy-info': informationModal('Buy', 'Buying digital assets is not enabled in this wallet.'); break;
      case 'card-info': informationModal('PXS Card', 'PXS card services are not available yet.'); break;
      case 'swap-direction': if (typeof window.notify === 'function') window.notify('Swap direction preview only — no tokens are connected.'); break;
      case 'connect':
      case 'connect-wallet': connectEvmWallet(actionEl || document.getElementById('pxsConnectWallet')); break;
      case 'mining-info': informationModal('PXS proof-of-work participation', 'The browser solves a server-issued SHA-256 challenge. This is a participation task, not consensus-network mining or transferable token issuance.'); break;
      case 'participation-start': window.PXSApp?.startParticipation(); break;
      case 'participation-complete': window.PXSApp?.completeParticipation(); break;
      case 'task-submit': window.PXSApp?.submitTask(actionEl?.dataset.taskCode, actionEl); break;
      case 'admin-badge-save': {
        const card = actionEl?.closest('[data-member-id]');
        const id = actionEl?.dataset.memberId;
        const badge = card?.querySelector('[data-member-badge]')?.value;
        const reason = card?.querySelector('[data-member-reason]')?.value?.trim() || '';
        if (!id || !['Copper','Bronze','Silver','Gold','Diamond'].includes(badge) || !window.PXSApp?.isAdmin?.()) break;
        if (reason.length < 5 || reason.length > 500) { window.notify?.('Enter a badge decision reason between 5 and 500 characters.'); card?.querySelector('[data-member-reason]')?.focus(); break; }
        actionEl.disabled = true; actionEl.textContent = 'Saving…';
        window.PXSApp.adminSetMemberBadge(id, badge, reason).then(async () => {
          if (card?.querySelector('[data-member-reason]')) card.querySelector('[data-member-reason]').value = '';
          await window.PXSApp.adminRefresh();
          window.notify?.('Member badge updated and audit record saved.');
        }).catch(error => {
          if (actionEl?.isConnected) { actionEl.disabled = false; actionEl.textContent = 'Save badge'; }
          window.notify?.('Badge update failed: ' + (error?.message || 'Administration service error'));
        });
        break;
      }
      case 'admin-task-review': {
        const id = actionEl?.dataset.submissionId;
        const status = actionEl?.dataset.reviewStatus;
        if (!id || !['approved','rejected'].includes(status) || !window.PXSApp?.isAdmin?.()) break;
        actionEl.disabled = true; actionEl.textContent = 'Saving…';
        window.PXSApp.adminReviewTaskSubmission(id, status).then(async () => {
          await window.PXSApp.adminRefresh();
          window.notify?.(status === 'approved' ? 'Task approved. Credits remain subject to policy.' : 'Task rejected and recorded.');
        }).catch(error => {
          if (actionEl?.isConnected) { actionEl.disabled = false; actionEl.textContent = status === 'approved' ? 'Approve' : 'Reject'; }
          window.notify?.('Task review failed: ' + (error?.message || 'Rewards service error'));
        });
        break;
      }
      case 'claim-daily': window.PXSApp?.claimDaily(); break;
      case 'pxs-signout': window.PXSApp?.signOut(); break;
      case 'copy-referral': window.PXSApp?.copyReferral(); break;
      case 'admin-refresh': window.PXSApp?.adminRefresh().catch(error => window.notify?.(error.message)); break;
      case 'admin-qualify': {
        const id = actionEl?.dataset.referralId;
        if (!id || !window.PXSApp?.isAdmin?.()) break;
        // The explicit Qualify button click is the confirmation. Avoid the native
        // confirm() dialog, which can be suppressed by embedded/mobile browsers.
        // Keep the button locked while the server records the decision.
        if (actionEl) {
          actionEl.disabled = true;
          actionEl.textContent = 'Saving…';
        }
        window.PXSApp.adminSetReferralStatus(id, 'qualified')
          .then(async result => {
            try {
              await window.PXSApp.adminRefresh();
              window.notify?.(result?.unchanged
                ? 'This referral was already qualified.'
                : 'Referral qualified. No credits or tokens were issued.');
            } catch (refreshError) {
              window.notify?.('Referral decision was saved, but the panel could not refresh. Use Refresh data.');
            }
          })
          .catch(error => {
            if (actionEl?.isConnected) {
              actionEl.disabled = false;
              actionEl.textContent = 'Qualify';
            }
            window.notify?.(`Qualification failed: ${error?.message || 'Rewards service error'}`);
          });
        break;
      }
      case 'admin-reject': {
        const id = actionEl?.dataset.referralId;
        if (!id || !window.PXSApp?.isAdmin?.()) break;
        showModal(
          'Reject referral',
          '<p>Enter a reason for rejecting this referral. The decision will be recorded in the administration audit log.</p><label class="pxs-field" for="pxsRejectReason">Reason (5–500 characters)<textarea class="pxs-input" id="pxsRejectReason" rows="4" maxlength="500" placeholder="Explain why this referral is rejected"></textarea></label><p id="pxsRejectError" class="pxs-disclaimer" role="alert" hidden></p>',
          `<button class="outline-btn" type="button" data-action="close-modal">Cancel</button><button class="primary-btn" type="button" data-action="admin-reject-submit" data-referral-id="${escapeHtml(id)}">Reject referral</button>`
        );
        break;
      }
      case 'admin-reject-submit': {
        const id = actionEl?.dataset.referralId;
        const reason = document.getElementById('pxsRejectReason')?.value?.trim() || '';
        if (!id || !window.PXSApp?.isAdmin?.()) break;
        if (reason.length < 5 || reason.length > 500) {
          const error = document.getElementById('pxsRejectError');
          if (error) {
            error.textContent = 'Enter a reason between 5 and 500 characters.';
            error.hidden = false;
          }
          document.getElementById('pxsRejectReason')?.focus();
          break;
        }
        actionEl.disabled = true;
        actionEl.textContent = 'Saving…';
        window.PXSApp.adminSetReferralStatus(id, 'rejected', reason)
          .then(async result => {
            closeModal();
            try {
              await window.PXSApp.adminRefresh();
              window.notify?.(result?.unchanged
                ? 'This referral was already rejected.'
                : 'Referral rejected and recorded. No credits or tokens were issued.');
            } catch (_) {
              window.notify?.('Referral rejection was saved, but the panel could not refresh. Use Refresh data.');
            }
          })
          .catch(error => {
            if (actionEl?.isConnected) {
              actionEl.disabled = false;
              actionEl.textContent = 'Reject referral';
            }
            window.notify?.(`Rejection failed: ${error?.message || 'Rewards service error'}`);
          });
        break;
      }
      case 'notifications': renderPage('settings'); break;
      case 'profile': if (window.PXSApp?.showProfile) window.PXSApp.showProfile(showModal); else showModal('PXS account', '<p>Checking account connection…</p>', '<a class="primary-btn pxs-modal-link" href="login.html">Sign in</a>'); break;
      case 'close-modal': closeModal(); break;
    }
  }


  document.addEventListener('click', event => {
    const walletTab=event.target.closest('[data-wallet-tab]');
    if(walletTab){event.preventDefault();event.stopImmediatePropagation();setWalletTab(walletTab.dataset.walletTab);return;}
    const nav = event.target.closest('[data-page], [data-go]');
    if (nav) {
      event.preventDefault();
      event.stopImmediatePropagation();
      renderPage(nav.dataset.page || nav.dataset.go);
      return;
    }
    const actionEl = event.target.closest('[data-action]');
    if (actionEl) {
      event.preventDefault();
      event.stopImmediatePropagation();
      handleAction(actionEl.dataset.action, actionEl);
      return;
    }
    if (event.target.closest('#connectBtn')) {
      event.preventDefault(); event.stopImmediatePropagation(); handleAction('connect'); return;
    }
    if (event.target.closest('.icon-btn')) {
      event.preventDefault(); event.stopImmediatePropagation(); handleAction('notifications'); return;
    }
    if (event.target.closest('.profile-btn')) {
      event.preventDefault(); event.stopImmediatePropagation(); handleAction('profile'); return;
    }
    if (event.target.id === 'pxsModalBackdrop') closeModal();
    const toggle = event.target.closest('[data-toggle]');
    if (toggle) {
      const isOn = toggle.getAttribute('aria-pressed') !== 'true';
      toggle.setAttribute('aria-pressed', String(isOn));
      toggle.classList.toggle('is-on', isOn);
      if (toggle.dataset.toggle === 'compact') document.body.classList.toggle('pxs-compact-mode', isOn);
      if (toggle.dataset.toggle === 'motion') document.body.classList.toggle('pxs-reduced-motion', isOn);
      if (typeof window.notify === 'function') window.notify(`${toggle.dataset.toggle} preference ${isOn ? 'enabled' : 'disabled'} locally.`);
    }
  }, true);

  document.addEventListener('input', event => {
    if (event.target.id !== 'pxsAdminMemberSearch') return;
    const query = event.target.value.trim().toLowerCase();
    document.querySelectorAll('#pxsAdminMembers [data-member-id]').forEach(card => {
      card.hidden = query && !card.textContent.toLowerCase().includes(query);
    });
  });

  document.addEventListener('change', event => {
    if (event.target.id === 'pxsAdminReferralFilter') {
      if (window.PXSApp?.isAdmin?.()) {
        window.PXSApp.adminSetFilter?.(event.target.value);
        window.PXSApp.adminRefresh?.().catch(error => window.notify?.(error.message));
      }
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeModal();
  });

  // The original app.js keeps its overview as the default. These additions do not
  // replace or redraw it; they only enable separate destinations when selected.
  syncNavigation('overview');
  const requestedPage = new URLSearchParams(location.search).get('page');
  if (requestedPage && pageInfo[requestedPage]) renderPage(requestedPage);
})();

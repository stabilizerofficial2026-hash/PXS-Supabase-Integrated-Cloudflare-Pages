/* PXS additive frontend improvements.
   The original overview DOM and styles are preserved. This file adds separate
   views that reuse the original visual system and clearly label disconnected data. */
(() => {
  'use strict';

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
    mining: ['Mining node.', 'Start a server-verified browser proof session.'],
    tasks: ['Tasks & earn.', 'Complete verified PXS learning and community tasks.'],
    nodes: ['PXS nodes.', 'Review node information and deployment availability.'],
    rewards: ['Reward center.', 'Review your daily base, participation and referral reward categories.'],
    affiliate: ['Invite & earn.', 'Share your invitation link and review qualified referral activity.'],
    wallet: ['PXS wallet.', 'A clear preview of token balance and wallet actions.'],
    swap: ['PXS swap.', 'Review the swap interface; token exchange is not connected.'],
    market: ['Pax Silica ecosystem.', 'Explore the PXS ecosystem interface and availability status.'],
    analytics: ['Hash data dashboard.', 'Review hashrate, node activity and participation data when verified telemetry is connected.'],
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
          <p class="pxs-body-copy">Complete learning and community tasks while the PXS airdrop is pending. Task records are stored against your account. Off-chain credits are not active until the reward policy is approved; no PXS tokens are issued by task completion.</p>
          <div class="pxs-task-shortcuts"><button class="outline-btn" type="button" data-page="mining">Open proof-of-work session</button><button class="outline-btn" type="button" data-page="affiliate">Invite friends</button></div>
        </article>
        <div id="pxsTasksList" class="pxs-addon-stack"><div class="empty-state"><b>Loading tasks…</b><span>Checking task availability.</span></div></div>
      </section>`,
    mining: () => `
      <section class="pxs-addon-stack">
        <article class="panel pxs-addon-feature">
          ${panelHead('PXS PROOF-OF-WORK', 'Browser mining session', 'SHA-256 · PRE-LAUNCH')}
          <div class="pxs-mining-status"><div><span class="eyebrow">MINING SESSION STATUS</span><h2 id="pxsMiningStatus">Ready to mine</h2><p>A browser worker solves a server-issued SHA-256 challenge. The server independently verifies the submitted proof.</p></div><span class="status-warn"><i></i> OFF-CHAIN CREDITS</span></div>
          <div class="pxs-mining-center"><div class="pxs-progress-ring" id="pxsMiningRing"><span id="pxsMiningProgress">PoW</span></div><b id="pxsProofStatus">No active proof</b><small id="pxsMiningHint">Start mining to receive a unique challenge. Keep the session open for at least five minutes.</small></div>
          <div class="pxs-addon-metrics"><div><span>LOCAL HASHRATE</span><b id="pxsHashrate">—</b></div><div><span>SESSION TIME</span><b id="pxsDemoTime">—</b></div><div><span>REWARD RATE</span><b id="pxsRewardRate">Pending approval</b></div></div>
          <button class="primary-btn pxs-addon-full" id="pxsMiningToggle" data-action="participation-start" type="button">Start mining</button>
          <p class="pxs-disclaimer">Proof-of-work is computed in your browser and verified by the server. Hashrate is local telemetry, not a consensus-network statistic. PXS_CREDIT rewards remain disabled until an issuance policy is approved. Credits are not transferable PXS tokens.</p>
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
        <article class="panel">${panelHead('NODE ACTIVITY', 'Activity history', 'REGISTRY')}<div id="pxsNodeActivity">${empty('No node activity yet', 'A trusted node agent is not deployed.', '⌁')}</div></article>
      </section>`,

    rewards: () => `
      <section class="pxs-addon-stack">
        <div class="stats-grid">${stat('DAILY BASE CREDIT', 'Pending', 'Rate awaits PXS policy', '✧')}${stat('PARTICIPATION BONUS', 'Pending', 'Based on eligible activity', '▦')}${stat('REFERRAL REWARDS', 'Pending', 'Qualified invitations only', '↗')}${stat('CLAIMABLE TOKENS', '0.00', 'No tokens issued pre-launch', '◇')}</div>
        <article class="panel">${panelHead('HYBRID REWARD MODEL', 'Three reward streams', 'POLICY DISABLED')}<div class="pxs-info-row"><span>1. Daily base credit</span><b>Admin rate pending</b></div><div class="pxs-info-row"><span>2. Participation bonus</span><b>Eligibility rules pending</b></div><div class="pxs-info-row"><span>3. Qualified referrals</span><b>Commission rules pending</b></div><p class="pxs-disclaimer">These are planned off-chain reward credits, not issued or tradable PXS tokens. Rates, caps, eligibility and distribution dates must be approved before rewards are enabled.</p></article>
        <article class="panel">${panelHead('DAILY BASE', 'Daily participation credit', 'DISABLED')}<p class="pxs-body-copy" id="pxsDailyClaimStatus">Reward policy is disabled. No credit can currently be claimed.</p><button class="primary-btn pxs-addon-full" data-action="claim-daily" type="button" disabled id="pxsDailyClaimButton">Daily claim unavailable</button></article><article class="panel transactions">${panelHead('ACCOUNT HISTORY', 'Reward activity', 'LEDGER')}<div id="pxsRewardHistory">${empty('No reward records yet', 'Your verified reward ledger will appear here after eligible activity.', '✧')}</div></article>
      </section>`,

    affiliate: () => `
      <section class="pxs-addon-stack">
        <div class="stats-grid" data-referral-stat>${stat('INVITED MEMBERS', '—', 'Registered invitations', '♧')}${stat('QUALIFIED REFERRALS', '—', 'Admin-qualified only', '✓')}${stat('PENDING COMMISSION', '0.00', 'No pending payout', '◷')}${stat('CONFIRMED REWARDS', '—', 'Off-chain credit total', '✧')}</div>
        <article class="panel">${panelHead('YOUR INVITATION', 'Invite people to PXS', 'LINK PREVIEW')}<p class="pxs-body-copy">Your invitation link uses your server-generated referral code. Referral credits are only considered after manual qualification.</p><div class="pxs-referral-link"><code id="pxsReferralLink">Sign in to load your referral link</code><button class="outline-btn" type="button" data-action="copy-referral">Copy link</button></div><p class="pxs-disclaimer">Registration does not automatically earn a reward. Qualification and anti-abuse review are required.</p></article>
        <article class="panel">${panelHead('COMMISSION RULES', 'How invite rewards work', 'POLICY PENDING')}<div class="pxs-info-row"><span>Invitation created</span><b>No reward yet</b></div><div class="pxs-info-row"><span>Invitee registers</span><b>Verification required</b></div><div class="pxs-info-row"><span>Invitee qualifies</span><b>Eligibility check</b></div><div class="pxs-info-row"><span>Commission credited</span><b>After validation</b></div><p class="pxs-disclaimer">No multi-level commissions are assumed. Final commission amount, qualification criteria, caps, fraud checks and payout timing require an approved PXS policy.</p></article>
        <article class="panel">${panelHead('REFERRAL ACTIVITY', 'Your invitation history', 'SUPABASE')}<div id="pxsReferralActivity">${empty('No referrals yet', 'Invitations will appear here after registration.', '♧')}</div></article>
      </section>`,

    wallet: () => `
      <section class="pxs-addon-stack">
        <article class="panel pxs-wallet-balance"><div><span class="eyebrow">OFF-CHAIN PARTICIPATION CREDITS</span><div class="pxs-wallet-value" id="pxsWalletCredits">0.00 <small>PXS_CREDIT</small></div><p class="pxs-body-copy">Non-transferable database credits · not ERC-20 tokens</p><div class="pxs-info-row"><span>Verified PXS token distributions</span><b id="pxsWalletTokens">0.00 PXS</b></div></div><img src="assets/logos/pxs-cube.webp" alt="PXS cube"></article>
        <article class="panel">
          ${panelHead('EVM WALLET', 'Wallet connection', 'READ ONLY')}
          <div class="pxs-info-row"><span>Connection</span><b id="pxsEvmWalletStatus">Not connected</b></div>
          <div class="pxs-info-row"><span>Account</span><b id="pxsEvmWalletAddress">—</b></div>
          <div class="pxs-info-row"><span>Detected chain</span><b id="pxsEvmWalletChain">—</b></div>
          <button class="primary-btn pxs-addon-full" data-action="connect-wallet" id="pxsConnectWallet" type="button">Connect EVM wallet</button>
          <p class="pxs-disclaimer">Read-only connection: requests your account address and chain ID only. No signatures, token approvals, transactions or transfers are requested. A detected chain does not confirm the PXS token contract.</p>
        </article>
        <div class="pxs-wallet-actions"><button class="primary-btn" data-action="send" type="button">${icon('send')} Send</button><button class="outline-btn" data-action="receive" type="button">${icon('receive')} Receive</button></div>
        <article class="panel">${panelHead('TOKEN EXCHANGE', 'Swap PXS', 'PREVIEW')}<p class="pxs-body-copy">Review the token exchange interface. No live quote or swap service is connected.</p><button class="text-btn" data-page="swap" type="button">Open swap preview <span>→</span></button></article>
        <article class="panel">${panelHead('ACCOUNT HISTORY', 'Recent transactions', 'EMPTY')}${empty('No transactions yet', 'On-chain transaction history is not connected.', '↔')}</article>
        <p class="pxs-disclaimer">PXS_CREDIT is an off-chain database balance. Blockchain token balances and transfers are not connected.</p>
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
        <article class="panel">${panelHead('ECOSYSTEM AREAS', 'Explore PXS', 'INTERFACE PREVIEW')}<div class="pxs-ecosystem-grid"><button data-page="mining" type="button">${icon('pickaxe')}<b>Mining</b><small>Node participation</small></button><button data-page="wallet" type="button">${icon('wallet')}<b>Wallet</b><small>Token interface</small></button><button data-page="rewards" type="button">${icon('gift')}<b>Rewards</b><small>Reward history</small></button><button data-page="analytics" type="button">${icon('analytics')}<b>Analytics</b><small>Network metrics</small></button></div></article>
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

  let evmWalletState = { account: null, chainId: null };
  let evmWalletListenersBound = false;

  function updateEvmWalletPanel() {
    const status = document.getElementById('pxsEvmWalletStatus');
    const address = document.getElementById('pxsEvmWalletAddress');
    const chain = document.getElementById('pxsEvmWalletChain');
    const button = document.getElementById('pxsConnectWallet');
    if (!status || !address || !chain) return;
    status.textContent = evmWalletState.account ? 'Connected' : 'Not connected';
    address.textContent = evmWalletState.account || '—';
    chain.textContent = evmWalletState.chainId ? evmWalletState.chainId : '—';
    if (button) button.textContent = evmWalletState.account ? 'Reconnect wallet' : 'Connect EVM wallet';
  }

  function bindEvmWalletEvents(provider) {
    if (evmWalletListenersBound || typeof provider.on !== 'function') return;
    evmWalletListenersBound = true;
    provider.on('accountsChanged', accounts => {
      const account = Array.isArray(accounts) ? accounts[0] : null;
      evmWalletState.account = /^0x[a-fA-F0-9]{40}$/.test(account || '') ? account : null;
      updateEvmWalletPanel();
    });
    provider.on('chainChanged', chainId => {
      evmWalletState.chainId = /^0x[0-9a-fA-F]+$/.test(chainId || '') ? chainId : null;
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
      evmWalletState = { account, chainId };
      bindEvmWalletEvents(provider);
      updateEvmWalletPanel();
      window.notify?.('Wallet connected in read-only mode. No transaction or token approval was requested.');
    } catch (error) {
      const message = error?.code === 4001
        ? 'Wallet connection was declined.'
        : (error?.message || 'Wallet connection failed.');
      window.notify?.(message);
    } finally {
      if (button?.isConnected) button.disabled = false;
      updateEvmWalletPanel();
    }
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
    if (selected === 'wallet') updateEvmWalletPanel();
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
    showModal(title, `<p>${message}</p><p class="pxs-modal-note">Frontend preview only. No transaction or account operation has been performed.</p>`, '<button class="primary-btn" data-action="close-modal" type="button">Understood</button>');
  }

  function handleAction(action, actionEl = null) {
    switch (action) {
      case 'send': informationModal('Send PXS', 'A wallet connection and verified transaction service are not configured. Sending tokens is unavailable.'); break;
      case 'receive': informationModal('Receive PXS', 'No wallet is connected, so there is no receiving address or QR code to display.'); break;
      case 'swap-info': informationModal('Swap unavailable', 'A token exchange service, price quote and connected wallet are not configured. No swap can be previewed or executed.'); break;
      case 'swap-direction': if (typeof window.notify === 'function') window.notify('Swap direction preview only — no tokens are connected.'); break;
      case 'connect':
      case 'connect-wallet': connectEvmWallet(actionEl || document.getElementById('pxsConnectWallet')); break;
      case 'mining-info': informationModal('Mining is pre-launch', 'The mining screen is a local simulation only. No device mining, blockchain work or PXS reward accrual occurs.'); break;
      case 'mining-demo-start': startMiningDemo(); break;
      case 'mining-demo-pause': pauseMiningDemo(); break;
      case 'participation-start': window.PXSApp?.startParticipation(); break;
      case 'participation-complete': window.PXSApp?.completeParticipation(); break;
      case 'task-submit': window.PXSApp?.submitTask(actionEl?.dataset.taskCode, actionEl); break;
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
      case 'notifications': showModal('Notifications', `${empty('No notifications yet', 'System updates and account notifications will appear here when a notification service is connected.', '♧')}`); break;
      case 'profile': if (window.PXSApp?.showProfile) window.PXSApp.showProfile(showModal); else showModal('PXS account', '<p>Checking account connection…</p>', '<a class="primary-btn pxs-modal-link" href="login.html">Sign in</a>'); break;
      case 'close-modal': closeModal(); break;
    }
  }


  let demoMiningTimer = null;
  let demoMiningSeconds = 0;
  let demoMiningActive = false;
  function formatDuration(total) {
    const h = String(Math.floor(total / 3600)).padStart(2, '0');
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
    const sec = String(total % 60).padStart(2, '0');
    return `${h}:${m}:${sec}`;
  }
  function paintMiningDemo() {
    const elapsed = document.getElementById('pxsDemoTime');
    const status = document.getElementById('pxsMiningStatus');
    const hash = document.getElementById('pxsDemoHashrate');
    const progress = document.getElementById('pxsMiningProgress');
    const ring = document.getElementById('pxsMiningRing');
    const button = document.getElementById('pxsMiningToggle');
    const hint = document.getElementById('pxsMiningHint');
    if (!elapsed || !status || !hash || !progress || !ring || !button || !hint) return;
    elapsed.textContent = formatDuration(demoMiningSeconds);
    const percent = demoMiningActive ? Math.min(99, (demoMiningSeconds % 60) * 100 / 60) : 0;
    progress.innerHTML = `${Math.floor(percent)}<small>%</small>`;
    ring.style.background = `radial-gradient(circle at center, #0b2038 58%, transparent 60%), conic-gradient(#21c5ff ${percent * 3.6}deg, #183956 0deg 360deg)`;
    status.textContent = demoMiningActive ? 'Demo session running' : (demoMiningSeconds ? 'Demo session paused' : 'Ready to simulate');
    hash.textContent = demoMiningActive ? `${(420 + (demoMiningSeconds % 13) * 7).toLocaleString()} H/s` : '0 H/s';
    hint.textContent = demoMiningActive ? 'Simulated node activity — not connected to a real network.' : 'Start a local demo session to preview the node interface.';
    button.textContent = demoMiningActive ? 'Pause demo session' : (demoMiningSeconds ? 'Resume demo session' : 'Start demo session');
    button.dataset.action = demoMiningActive ? 'mining-demo-pause' : 'mining-demo-start';
  }
  function startMiningDemo() {
    if (demoMiningActive) return;
    demoMiningActive = true;
    if (demoMiningTimer) clearInterval(demoMiningTimer);
    demoMiningTimer = setInterval(() => { demoMiningSeconds += 1; paintMiningDemo(); }, 1000);
    paintMiningDemo();
    if (typeof window.notify === 'function') window.notify('Demo mining session started. No real PXS is being mined.');
  }
  function pauseMiningDemo() {
    demoMiningActive = false;
    if (demoMiningTimer) clearInterval(demoMiningTimer);
    demoMiningTimer = null;
    paintMiningDemo();
    if (typeof window.notify === 'function') window.notify('Demo mining session paused.');
  }
  async function copyDemoReferral() {
    const value = document.getElementById('pxsReferralLink')?.textContent || '';
    try {
      await navigator.clipboard.writeText(value);
      if (typeof window.notify === 'function') window.notify('Demo placeholder copied. It is not a live referral link.');
    } catch (_) {
      if (typeof window.notify === 'function') window.notify('Clipboard unavailable. The displayed link is a demo placeholder.');
    }
  }

  document.addEventListener('click', event => {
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
})();

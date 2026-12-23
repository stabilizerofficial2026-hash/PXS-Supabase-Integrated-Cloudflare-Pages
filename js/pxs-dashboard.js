(() => {
  'use strict';
  const auth = window.PXSAuth;
  const referralParam = new URLSearchParams(location.search).get("ref");
  const referralCode = /^[A-Fa-f0-9]{8,64}$/.test(referralParam || "")
    ? referralParam.toUpperCase()
    : (() => { try { return sessionStorage.getItem("pxs_pending_referral") || ""; } catch (_) { return ""; } })();
  if (referralCode) { try { sessionStorage.setItem("pxs_pending_referral", referralCode); } catch (_) {} }
  function loginUrl() { return referralCode ? `/login.html?ref=${encodeURIComponent(referralCode)}` : "/login.html"; }
  const toast = (message) => window.notify ? window.notify(message) : alert(message);
  const fmt = (value) => Number(value || 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 8});
  let summary = null;
  let activeSessionId = null;
  let sessionStartedAt = null;
  let powChallenge = null;
  let powNonce = null;
  let powHash = null;
  let powWorker = null;
  let powHashrate = 0;
  let miningUiTimer = null;
  let refreshPromise = null;

  function client() { return auth?.configured ? auth.client : null; }
  function setText(id, value) { const el = document.getElementById(id); if (el) el.textContent = value; }
  function setHTML(id, value) { const el = document.getElementById(id); if (el) el.innerHTML = value; }
  function signedIn() { return Boolean(client()); }
  async function rewardsApi(action, extra = {}) {
    const config = window.PXS_SUPABASE_CONFIG || {};
    if (!config.rewardsUrl || !config.rewardsKey) {
      throw new Error("PXS Rewards Engine is not configured.");
    }
    const {data, error} = await client().auth.getSession();
    if (error || !data?.session?.access_token) {
      throw new Error("Please sign in again.");
    }
    const response = await fetch(
      `${config.rewardsUrl}/functions/v1/pxs-rewards-api`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": config.rewardsKey,
          "Authorization": `Bearer ${data.session.access_token}`
        },
        body: JSON.stringify({action, ...extra})
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Rewards service request failed.");
    return payload;
  }

  async function requireUser() {
    if (!client()) { toast('Supabase is not configured.'); location.href = loginUrl(); return null; }
    const {data, error} = await client().auth.getUser();
    if (error || !data?.user) { toast('Please sign in to continue.'); location.href = loginUrl(); return null; }
    return data.user;
  }

  async function refresh() {
    if (!client()) return null;
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      const response = await rewardsApi("dashboard");
      summary = response.data || {};
      const demo = summary.demo_rewards || {};
      const demoProgram = demo.program || {};
      const demoActive = Boolean(demoProgram.active);

      const active = summary.active_session || null;
      const nextSessionId = active?.id || null;
      const nextChallenge = active?.pow_challenge || null;
      if (nextSessionId !== activeSessionId || nextChallenge !== powChallenge) {
        if (powWorker) { powWorker.terminate(); powWorker = null; }
        powNonce = null;
        powHash = null;
        powHashrate = 0;
      }
      activeSessionId = nextSessionId;
      sessionStartedAt = active?.started_at ? Date.parse(active.started_at) : null;
      powChallenge = nextChallenge;
      if (active?.pow_required && powChallenge) startPowWorker(powChallenge, active.pow_difficulty_bits || 16);
      if (!activeSessionId) {
        if (powWorker) { powWorker.terminate(); powWorker = null; }
        if (miningUiTimer) { clearInterval(miningUiTimer); miningUiTimer = null; }
        sessionStartedAt = null;
        powChallenge = null;
        powNonce = null;
        powHash = null;
        powHashrate = 0;
      }
      const cancelButton = document.getElementById('pxsCancelMining');
      if (cancelButton) cancelButton.hidden = !activeSessionId;

      let profile = summary.profile || {};
      try {
        const identity = await auth.getMemberProfile();
        profile = {...profile, display_name: identity.display_name || identity.nickname, nickname: identity.nickname, avatar_url: identity.avatar_url, badge_name: identity.badge_name, country: identity.country, uid_number: identity.uid_number};
        summary.profile = profile;
      } catch (_) {}
      setText("pxsWalletCredits", `${fmt(summary.credit_balance)} PXS_CREDIT`);
      const overviewBalance = document.querySelector(".stat-featured .stat-value");
      if (overviewBalance) overviewBalance.innerHTML = `${fmt(summary.credit_balance)} <small>PXS_CREDIT</small>`;
      const overviewNote = document.querySelector(".stat-featured .stat-foot .muted");
      if (overviewNote) overviewNote.textContent = "Off-chain participation credits";
      setText("pxsWalletTokens", `${fmt(summary.token_distribution_total)} PXS`);
      setText("pxsDemoBalance", fmt(demo.balance));
      setText("pxsDemoToday", fmt(demo.today_points));
      setText("pxsDemoReferralBalance", fmt(demo.balance));
      setText("pxsDemoProgramStatus", demoActive ? "Active · Community Points" : "Not active");
      const secondsLeft = Number(demoProgram.seconds_remaining || 0);
      const daysLeft = Math.floor(secondsLeft / 86400);
      const hoursLeft = Math.floor((secondsLeft % 86400) / 3600);
      setText("pxsDemoCountdown", demoActive ? `${daysLeft}d ${hoursLeft}h remaining` : "Not started");
      const demoClaimButton = document.getElementById("pxsDemoClaimButton");
      if (demoClaimButton) {
        demoClaimButton.disabled = !demoActive;
        demoClaimButton.textContent = demoActive ? "Claim daily points" : "Daily points claim unavailable";
      }
      setText("pxsDemoClaimStatus", demoActive
        ? `Claim once per UTC day. You have earned ${fmt(demo.today_points)} of the ${fmt(demoProgram.daily_cap_points)} points daily cap today.`
        : "The 90-day Community Points program is not active.");
      const demoLedger = document.getElementById("pxsDemoLedger");
      if (demoLedger) {
        const entries = demo.ledger || [];
        demoLedger.innerHTML = entries.length
          ? `<div class="pxs-data-list pxs-demo-ledger">${entries.map(row => `<div class="pxs-info-row"><span>${escapeHtml(String(row.description || row.category).replace(/\bdemo\b/gi, "").replace(/\s{2,}/g, " ").trim())}<small>${new Date(row.created_at).toLocaleString()}</small></span><b>+${fmt(row.points)} points</b></div>`).join("")}</div>`
          : '<div class="empty-state"><div class="empty-symbol">✧</div><b>No points earned yet</b><span>Verified activities will appear here when the program is active.</span></div>';
      }
      setText("pxsRewardRate", demoActive ? `${fmt(demoProgram.participation_points_per_minute)} points/min` : "Program inactive");
      setText("pxsReferralLink", profile.referral_code
        ? `${location.origin}/login.html?ref=${encodeURIComponent(profile.referral_code)}`
        : "Referral code unavailable");

      const name = profile.display_name || "PXS Member";
      document.querySelectorAll(".profile-btn").forEach(el => {
        el.textContent = name.trim().charAt(0).toUpperCase() || "P";
        el.setAttribute("aria-label", `Account: ${name}`);
      });

      const policy = summary.reward_policy || {};
      const claimButton = document.getElementById("pxsDailyClaimButton");
      if (claimButton) {
        claimButton.disabled = !(policy.enabled && Number(policy.daily_base_credits) > 0);
        claimButton.textContent = claimButton.disabled ? "Daily claim unavailable" : "Claim daily credit";
      }
      setText("pxsDailyClaimStatus",
        policy.enabled && Number(policy.daily_base_credits) > 0
          ? `Daily base credit policy is active: ${fmt(policy.daily_base_credits)} PXS_CREDIT. One claim per UTC day.`
          : "Reward policy is disabled or the daily rate is zero. No credit can currently be claimed."
      );

      const ledgerRows = summary.ledger || [];
      if (document.getElementById("pxsRewardHistory")) {
        setHTML("pxsRewardHistory", ledgerRows.length
          ? `<div class="pxs-data-list">${ledgerRows.map(row => `<div class="pxs-info-row"><span>${escapeHtml(String(row.description || row.category).replace(/\bdemo\b/gi, "").replace(/\s{2,}/g, " ").trim())}<small>${new Date(row.created_at).toLocaleString()}</small></span><b>${fmt(row.amount)} ${escapeHtml(row.asset_type)}</b></div>`).join("")}</div>`
          : '<div class="empty-state"><div class="empty-symbol">✧</div><b>No reward records yet</b><span>Verified ledger entries will appear here.</span></div>');
      }

      const referralRows = summary.referrals || [];
      const qualified = referralRows.filter(row => row.status === "qualified").length;
      const affiliateStats = document.querySelectorAll("[data-referral-stat] .stat-value");
      if (affiliateStats[0]) affiliateStats[0].textContent = String(referralRows.length);
      if (affiliateStats[1]) affiliateStats[1].textContent = String(qualified);
      if (affiliateStats[2]) affiliateStats[2].textContent = demoActive ? `${fmt(demoProgram.referral_points)} pts` : "Inactive";
      if (affiliateStats[3]) affiliateStats[3].textContent = fmt(demo.balance);
      const referralActivity = document.getElementById("pxsReferralActivity");
      if (referralActivity) {
        referralActivity.innerHTML = referralRows.length
          ? `<div class="pxs-data-list">${referralRows.map(row => `<div class="pxs-info-row"><span>Invitation · ${new Date(row.created_at).toLocaleDateString()}</span><b>${escapeHtml(row.status)}</b></div>`).join("")}</div>`
          : '<div class="empty-state"><div class="empty-symbol">♧</div><b>No referrals yet</b><span>Invitations will appear here after registration.</span></div>';
      }

      const nodes = summary.nodes || [];
      setText("pxsNodeCount", `${nodes.length} / 01`);
      setText("pxsNodeStatus", nodes.some(node => node.status === "active") ? `${nodes.filter(node => node.status === "active").length} active` : "No active nodes");
      setText("pxsNodeActivity", nodes.length ? `${nodes.length} registered node(s)` : "No node registered");

      const label = document.querySelector(".updated-label");
      if (label) label.textContent = "Supabase rewards account data";
      return summary;
    })().finally(() => { refreshPromise = null; });
    return refreshPromise;
  }

  let adminAccess = false;
  let adminFilter = "all";
  async function adminRefresh() {
    if (!adminAccess) throw new Error("Owner administration access is not available.");
    setText("pxsAdminStatus", "Loading protected administration data…");
    const [overviewResponse, referralsResponse, taskResponse, membersResponse] = await Promise.all([
      rewardsApi("admin_overview"),
      rewardsApi("admin_list_referrals", {status: adminFilter}),
      rewardsApi("admin_list_task_submissions"),
      rewardsApi("admin_list_members")
    ]);
    const overview = overviewResponse.overview || {};
    const counts = overview.counts || {};
    const policy = overview.policy || {};
    const countMarkup = [
      ["Synced profiles", counts.profiles], ["Referrals", counts.referrals],
      ["Registered", counts.registered_referrals], ["Qualified", counts.qualified_referrals],
      ["Rejected", counts.rejected_referrals], ["PXS_TOKEN ledger", counts.token_ledger_entries]
    ].map(([label, value]) => `<article class="stat-card"><div class="stat-top"><span>${escapeHtml(label)}</span></div><div class="stat-value">${Number(value || 0).toLocaleString()}</div></article>`).join("");
    setHTML("pxsAdminCounts", countMarkup);
    setHTML("pxsAdminPolicy", `
      <div class="pxs-info-row"><span>Reward policy</span><b>${policy.enabled ? "Enabled" : "Disabled"}</b></div>
      <div class="pxs-info-row"><span>Daily base credit</span><b>${fmt(policy.daily_base_credits)} PXS_CREDIT</b></div>
      <div class="pxs-info-row"><span>Participation rate / minute</span><b>${fmt(policy.participation_credits_per_minute)} PXS_CREDIT</b></div>
      <div class="pxs-info-row"><span>Qualified referral rate</span><b>${fmt(policy.referral_credits_per_qualified)} PXS_CREDIT</b></div>
      <div class="pxs-info-row"><span>Maximum daily credits</span><b>${fmt(policy.max_daily_credits)} PXS_CREDIT</b></div>
      <p class="pxs-disclaimer">This panel is read-only for reward policy. Credits remain disabled and PXS_TOKEN distribution is not available here.</p>`);
    const rows = referralsResponse.referrals || [];
    setText("pxsAdminStatus", `Owner/admin verified · ${rows.length} referral record(s) shown · updated ${new Date().toLocaleTimeString()}`);
    setHTML("pxsAdminReferrals", rows.length ? rows.map(row => {
      const inviter = row.inviter?.display_name || String(row.inviter_id || "").slice(0, 8) || "Unknown";
      const invitee = row.invitee?.display_name || String(row.invitee_id || "").slice(0, 8) || "Unknown";
      const created = row.created_at ? new Date(row.created_at).toLocaleString() : "Date unavailable";
      const status = String(row.status || "unknown");
      const canReview = status === "registered";
      return `<article class="pxs-admin-referral">
        <div class="pxs-admin-referral-top"><div><b>${escapeHtml(invitee)}</b><small>Invited by ${escapeHtml(inviter)} · ${escapeHtml(created)}</small></div><span class="pxs-admin-status pxs-status-${escapeHtml(status)}">${escapeHtml(status)}</span></div>
        <small class="pxs-admin-id">Referral ID: ${escapeHtml(row.id)}</small>
        ${canReview ? `<div class="pxs-admin-actions"><button class="outline-btn" type="button" data-action="admin-qualify" data-referral-id="${escapeHtml(row.id)}">Qualify</button><button class="outline-btn pxs-admin-reject" type="button" data-action="admin-reject" data-referral-id="${escapeHtml(row.id)}">Reject</button></div>` : ""}
      </article>`;
    }).join("") : '<div class="empty-state"><div class="empty-symbol">♧</div><b>No referrals in this filter</b><span>New referral registrations will appear here after sync.</span></div>');
    const taskRows = taskResponse.submissions || [];
    setHTML("pxsAdminTaskSubmissions", taskRows.length ? taskRows.map(row => {
      const member = row.member?.display_name || String(row.user_id || '').slice(0,8);
      const title = row.task?.title || 'PXS task';
      const submitted = row.submitted_at ? new Date(row.submitted_at).toLocaleString() : 'Date unavailable';
      const status = String(row.status || 'unknown');
      const actions = status === 'submitted'
        ? '<div class="pxs-admin-actions"><button class="outline-btn" type="button" data-action="admin-task-review" data-submission-id="' + escapeHtml(row.id) + '" data-review-status="approved">Approve</button><button class="outline-btn pxs-admin-reject" type="button" data-action="admin-task-review" data-submission-id="' + escapeHtml(row.id) + '" data-review-status="rejected">Reject</button></div>'
        : '';
      return '<article class="pxs-admin-referral"><div class="pxs-admin-referral-top"><div><b>' + escapeHtml(title) + '</b><small>' + escapeHtml(member) + ' · ' + escapeHtml(submitted) + '</small></div><span class="pxs-admin-status pxs-status-' + escapeHtml(status) + '">' + escapeHtml(status) + '</span></div><p class="pxs-body-copy">' + escapeHtml(row.response) + '</p>' + actions + '</article>';
    }).join('') : '<div class="empty-state"><b>No task submissions</b><span>Member submissions will appear here for review.</span></div>');
    const members = membersResponse.members || [];
    setHTML("pxsAdminMembers", members.length ? members.map(member => {
      const badge = ["Copper", "Bronze", "Silver", "Gold", "Diamond", "Platinum"].includes(member.badge_name) ? member.badge_name : "Copper";
      const avatar = member.avatar_url ? '<img class="pxs-admin-member-avatar" src="' + escapeHtml(member.avatar_url) + '" alt="" loading="lazy">' : '<span class="pxs-admin-member-avatar pxs-admin-member-placeholder">P</span>';
      return '<article class="pxs-admin-referral pxs-admin-member" data-member-id="' + escapeHtml(member.id) + '">' +
        '<div class="pxs-admin-referral-top"><div class="pxs-admin-member-ident">' + avatar + '<div><b>' + escapeHtml(member.nickname || "PXS Member") + '</b><small>' + escapeHtml(member.uid_number || "UID unavailable") + ' · ' + escapeHtml(member.country || "Country not set") + '</small></div></div><span class="pxs-admin-status pxs-status-qualified">' + escapeHtml(badge) + '</span></div>' +
        '<div class="pxs-admin-badge-controls"><label>Badge<select class="pxs-input" data-member-badge><option ' + (badge === "Copper" ? "selected" : "") + '>Copper</option><option ' + (badge === "Bronze" ? "selected" : "") + '>Bronze</option><option ' + (badge === "Silver" ? "selected" : "") + '>Silver</option><option ' + (badge === "Gold" ? "selected" : "") + '>Gold</option><option ' + (badge === "Diamond" ? "selected" : "") + '>Diamond</option></select></label><label>Reason<input class="pxs-input" data-member-reason maxlength="500" placeholder="Required: explain the badge decision"></label><button class="outline-btn" type="button" data-action="admin-badge-save" data-member-id="' + escapeHtml(member.id) + '">Save badge</button></div></article>';
    }).join("") : '<div class="empty-state"><b>No member profiles found</b><span>Registered member profiles will appear here after sync.</span></div>');
    const audit = overview.recent_audit || [];
    setHTML("pxsAdminAudit", audit.length ? audit.map(item => `<div class="pxs-info-row"><span>${escapeHtml(item.action)}<small>${escapeHtml(item.reason || "")}</small></span><b>${item.created_at ? escapeHtml(new Date(item.created_at).toLocaleString()) : "—"}</b></div>`).join("") : '<div class="empty-state"><b>No administration actions yet</b><span>Referral decisions will be recorded here.</span></div>');
    return overview;
  }
  function adminSetFilter(value) { adminFilter = ["all", "registered", "qualified", "rejected"].includes(value) ? value : "all"; }
  async function adminSetReferralStatus(referralId, status, reason = null) {
    if (!adminAccess) throw new Error("Owner administration access is not available.");
    const action = status === "qualified" ? "admin_qualify_referral" : "admin_reject_referral";
    return rewardsApi(action, {referral_id: referralId, ...(reason ? {reason} : {})});
  }
  async function loadTasks() {
    const host = document.getElementById('pxsTasksList');
    if (!host) return;
    host.innerHTML = '<div class="empty-state"><b>Loading tasks…</b><span>Checking verified task availability.</span></div>';
    try {
      if (!client()) throw new Error('Sign in to access tasks.');
      const response = await rewardsApi('tasks_list');
      const tasks = response.tasks || [];
      if (!tasks.length) {
        host.innerHTML = '<div class="empty-state"><b>No active tasks</b><span>New verified tasks will appear here.</span></div>';
        return;
      }
      host.innerHTML = tasks.map(task => {
        const submission = task.submission;
        const status = submission?.status || 'available';
        const canResubmit = task.task_type === 'manual' && status === 'rejected';
        const done = Boolean(submission) && !canResubmit;
        const statusLabel = status === 'approved' ? 'Completed' : status === 'submitted' ? 'Under review' : canResubmit ? 'Revision requested' : 'Available';
        const taskCode = escapeHtml(task.task_code);
        const responseField = task.task_type === 'quiz'
          ? '<label class="pxs-task-field"><span>Your answer</span><small class="pxs-task-hint">Answer in one word, for example yes or no.</small><input id="pxsTaskResponse_' + taskCode + '" name="response" class="pxs-input" type="text" inputmode="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="1000" required placeholder="Type your answer" ' + (done ? 'disabled' : '') + '></label>'
          : '<label class="pxs-task-field"><span>Your feedback</span><textarea id="pxsTaskResponse_' + taskCode + '" name="response" class="pxs-input" rows="4" minlength="10" maxlength="1000" required autocomplete="off" autocapitalize="sentences" spellcheck="true" placeholder="Describe your suggestion or issue (at least 10 characters)" ' + (done ? 'disabled' : '') + '></textarea></label>';
        const question = task.quiz_question ? '<p class="pxs-task-question">' + escapeHtml(task.quiz_question) + '</p>' : '';
        return '<form class="panel pxs-task-card pxs-task-form" data-task-form data-task-code="' + taskCode + '" data-task-type="' + escapeHtml(task.task_type) + '" novalidate><div class="pxs-task-top"><div><span class="eyebrow">' + (task.task_type === 'quiz' ? 'KNOWLEDGE TASK' : 'COMMUNITY TASK') + '</span><h3>' + escapeHtml(task.title) + '</h3></div><span class="tag tag-muted">' + escapeHtml(statusLabel) + '</span></div><p class="pxs-body-copy">' + escapeHtml(task.description) + '</p><p class="pxs-task-instructions">' + escapeHtml(task.instructions) + '</p>' + question + responseField + '<div class="pxs-task-bottom"><span>' + (Number(task.demo_points) > 0 ? Number(task.demo_points) + ' Community Points after verification' : 'Points currently unavailable') + '</span>' + (done ? '' : '<button class="primary-btn" type="submit">' + (canResubmit ? 'Resubmit feedback' : 'Submit task') + '</button>') + '</div>' + (submission?.review_note ? '<p class="pxs-disclaimer">Review note: ' + escapeHtml(submission.review_note) + '</p>' : '') + '<p class="pxs-disclaimer">Community Points have no monetary value and are not PXS tokens.</p></form>';
      }).join('');
      host.querySelectorAll('[data-task-form]').forEach(form => {
        form.addEventListener('submit', event => {
          event.preventDefault();
          const button = form.querySelector('button[type="submit"]');
          submitTask(form.dataset.taskCode, button, form);
        });
      });
      host.querySelectorAll('.pxs-task-field input, .pxs-task-field textarea').forEach(field => {
        field.addEventListener('input', () => field.setCustomValidity(''));
      });
    } catch (error) {
      host.innerHTML = '<div class="empty-state"><b>Tasks unavailable</b><span>' + escapeHtml(error.message || 'Could not load tasks.') + '</span><a class="text-btn" href="login.html">Sign in</a></div>';
    }
  }
  async function submitTask(taskCode, button, form = null) {
    const field = form?.querySelector('[name="response"]') || document.getElementById('pxsTaskResponse_' + taskCode);
    const responseText = field?.value?.trim() || '';
    const minimumLength = form?.dataset.taskType === 'manual' ? 10 : 1;
    if (!responseText || responseText.length < minimumLength) {
      toast(minimumLength > 1 ? 'Please enter at least 10 characters of useful feedback.' : 'Enter your answer before submitting.');
      field?.focus();
      return;
    }
    if (responseText.length > 1000) { toast('Responses must be 1,000 characters or fewer.'); field?.focus(); return; }
    if (button) { button.disabled = true; button.textContent = 'Submitting…'; }
    try {
      const result = await rewardsApi('task_submit', {task_code: taskCode, response: responseText});
      const status = result?.submission?.submission_status;
      await loadTasks();
      const demoPoints = Number(result?.demo_reward?.points_awarded || 0);
      toast(status === 'approved'
        ? (demoPoints > 0 ? `Knowledge check verified. ${fmt(demoPoints)} points recorded.` : 'Knowledge check verified. Points are currently unavailable.')
        : 'Task submitted for administrator review. Points are awarded only if approved during the active program. No token was issued.');
    } catch (error) {
      if (button?.isConnected) { button.disabled = false; button.textContent = 'Try again'; }
      toast(error.message || 'Task submission failed.');
    }
  }
  async function adminSetMemberBadge(memberId, badge, reason) {
    if (!adminAccess) throw new Error("Owner administration access is not available.");
    return rewardsApi("admin_set_member_badge", {member_id: memberId, badge, reason});
  }
  async function adminReviewTaskSubmission(submissionId, status) {
    if (!adminAccess) throw new Error('Owner administration access is not available.');
    return rewardsApi('admin_review_task_submission', {submission_id: submissionId, status});
  }
  async function walletChallenge(walletAddress, chainId) {
    if (!await requireUser()) throw new Error('Sign in to link a wallet.');
    return rewardsApi('wallet_challenge', {wallet_address: walletAddress, chain_id: Number(chainId)});
  }
  async function verifyWallet(challengeId, signature) {
    return rewardsApi('wallet_verify', {challenge_id: challengeId, signature});
  }
  async function loadWalletBindings() {
    if (!client()) return [];
    const response = await rewardsApi('wallet_status');
    const wallets = response.wallets || [];
    const address = window.PXSEvmWallet?.account?.toLowerCase();
    const chainId = Number.parseInt(window.PXSEvmWallet?.chainId || '', 16);
    const current = wallets.find(item => item.wallet_address === address && Number(item.chain_id) === chainId);
    window.PXSEvmWalletBound = Boolean(current);
    window.dispatchEvent(new CustomEvent('pxs-wallet-binding-status', {detail: {wallets, current: current || null}}));
    return wallets;
  }
  async function bindWallet(walletAddress, chainId, provider) {
    if (!provider || typeof provider.request !== 'function') throw new Error('Wallet provider is unavailable.');
    const challenge = await walletChallenge(walletAddress, chainId);
    const messageHex = '0x' + Array.from(new TextEncoder().encode(challenge.message), value => value.toString(16).padStart(2, '0')).join('');
    const signature = await provider.request({method: 'personal_sign', params: [messageHex, walletAddress]});
    const result = await verifyWallet(challenge.challenge_id, signature);
    window.PXSEvmWalletBound = true;
    return result.wallet;
  }
  async function initializeAdminAccess() {
    if (!client()) return false;
    try {
      await rewardsApi("admin_overview");
      adminAccess = true;
      document.querySelectorAll(".pxs-admin-nav").forEach(el => { el.hidden = false; });
      return true;
    } catch (_) {
      adminAccess = false;
      document.querySelectorAll(".pxs-admin-nav").forEach(el => { el.hidden = true; });
      return false;
    }
  }
  function showProfile(showModal) {
    if (!client()) { showModal('PXS account', '<p>Supabase is not configured on this dashboard.</p>', '<a class="primary-btn pxs-modal-link" href="login.html">Open login</a>'); return; }
    const profile = summary?.profile || {};
    const email = window.PXSApp?.email || 'Signed-in account';
    showModal('PXS account', `<div class="pxs-profile-row"><div class="pxs-avatar">${(profile.display_name || 'P').charAt(0)}</div><div><b>${escapeHtml(profile.display_name || 'PXS Member')}</b><small>${escapeHtml(email)}</small><small>${escapeHtml(profile.uid_number || '')} · ${escapeHtml(profile.badge_name || 'Copper')}</small></div></div><p>Participation credits: <strong>${fmt(summary?.credit_balance)} PXS_CREDIT</strong></p><p>Verified token distributions: <strong>${fmt(summary?.token_distribution_total)} PXS</strong></p>`, '<a class="primary-btn pxs-modal-link" href="member-profile.html">Edit public profile</a><button class="outline-btn" type="button" data-action="pxs-signout">Sign out</button>');
  }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
  function updateMiningReadyState() {
    if (!activeSessionId || !sessionStartedAt) return;
    const elapsed = Math.max(0, Math.floor((Date.now() - sessionStartedAt) / 1000));
    const remaining = Math.max(0, 300 - elapsed);
    setText('pxsDemoTime', `${Math.floor(elapsed / 60)} min ${elapsed % 60} sec`);
    if (!powNonce) return;
    const button = document.getElementById('pxsMiningToggle');
    if (remaining > 0) {
      setText('pxsMiningStatus', 'Proof found · minimum time remaining');
      setText('pxsProofStatus', 'Valid proof found · waiting for session minimum');
      setText('pxsMiningHint', `Your proof is ready. Keep this page open for ${Math.floor(remaining / 60)} min ${remaining % 60} sec more; the submit button will unlock automatically.`);
      if (button) {
        button.dataset.action = 'participation-complete';
        button.disabled = true;
        button.textContent = `Proof ready · ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
      }
    } else {
      setText('pxsMiningStatus', 'Proof ready · session can be completed');
      setText('pxsProofStatus', 'Proof ready for server verification');
      setText('pxsMiningHint', 'The five-minute minimum has been reached. Submit your proof to complete this session.');
      if (button) {
        button.dataset.action = 'participation-complete';
        button.disabled = false;
        button.textContent = 'Submit proof & complete';
      }
    }
  }
  function startMiningUiTimer() {
    if (miningUiTimer) clearInterval(miningUiTimer);
    updateMiningReadyState();
    miningUiTimer = setInterval(updateMiningReadyState, 1000);
  }

  function startPowWorker(challenge, difficultyBits = 16) {
    if (!challenge || powNonce || (powWorker && powChallenge === challenge)) return;
    if (powWorker) powWorker.terminate();
    powChallenge = challenge;
    try {
      powWorker = new Worker('/js/pxs-pow-worker.js');
    } catch (_) {
      setText('pxsProofStatus', 'Browser worker is unavailable. Reload the page or use a supported browser.');
      const retryButton = document.getElementById('pxsMiningToggle');
      if (retryButton) { retryButton.dataset.action = 'participation-retry-proof'; retryButton.disabled = false; retryButton.textContent = 'Retry proof search'; }
      return;
    }
    const miningButton = document.getElementById('pxsMiningToggle');
    if (miningButton) { miningButton.dataset.action = 'participation-retry-proof'; miningButton.disabled = true; miningButton.textContent = 'Finding proof…'; }
    powWorker.onmessage = (event) => {
      const message = event.data || {};
      if (message.type === 'progress') {
        powHashrate = Number(message.hashrate || 0);
        setText('pxsHashrate', `${powHashrate.toLocaleString()} H/s`);
        setText('pxsProofStatus', 'Searching for valid proof…');
      } else if (message.type === 'solution') {
        powNonce = String(message.nonce);
        powHash = String(message.hash);
        powHashrate = Number(message.hashrate || 0);
        setText('pxsHashrate', `${powHashrate.toLocaleString()} H/s`);
        setText('pxsProofStatus', 'Proof found · awaiting server verification');
        setText('pxsMiningStatus', 'Proof found · session active');
        setText('pxsMiningHint', 'Proof-of-work solution found. Keep the session active until the five-minute minimum, then complete it for server verification.');
        powWorker.terminate();
        powWorker = null;
        startMiningUiTimer();
        updateMiningReadyState();
      } else if (message.type === 'error') {
        setText('pxsProofStatus', message.message || 'Proof worker error');
        if (powWorker) powWorker.terminate();
        powWorker = null;
        const retryButton = document.getElementById('pxsMiningToggle');
        if (retryButton) { retryButton.dataset.action = 'participation-retry-proof'; retryButton.disabled = false; retryButton.textContent = 'Retry proof search'; }
      }
    };
    powWorker.onerror = () => {
      setText('pxsProofStatus', 'Proof worker failed. Retry the proof search or cancel this session.');
      if (powWorker) powWorker.terminate();
      powWorker = null;
      const retryButton = document.getElementById('pxsMiningToggle');
      if (retryButton) { retryButton.dataset.action = 'participation-retry-proof'; retryButton.disabled = false; retryButton.textContent = 'Retry proof search'; }
    };
    powWorker.postMessage({challenge, difficultyBits});
    setText('pxsProofStatus', 'Searching for valid proof…');
  }

  async function startParticipation() {
    const button = document.getElementById('pxsMiningToggle');
    if (button?.disabled) return;
    if (button) { button.disabled = true; button.textContent = 'Connecting to PXS…'; }
    setText('pxsMiningStatus', 'Contacting rewards service…');
    setText('pxsProofStatus', 'Requesting a server challenge…');
    setText('pxsMiningHint', 'Checking your signed-in account and requesting a secure session.');
    try {
      if (!await requireUser()) {
        if (button?.isConnected) { button.disabled = false; button.textContent = 'Start participation'; }
        return;
      }
      const response = await rewardsApi('start');
      activeSessionId = response?.session_id || null;
      if (!activeSessionId || !response?.challenge) throw new Error("Rewards service did not return a proof-of-work challenge.");
      sessionStartedAt = Date.parse(response.started_at) || Date.now();
      startMiningUiTimer();
      powChallenge = response.challenge;
      powNonce = null;
      powHash = null;
      powHashrate = 0;
      setText('pxsMiningStatus', response.resumed ? 'Existing proof-of-work session recovered' : 'Proof-of-work session active');
      setText('pxsMiningHint', response.resumed
        ? 'Your previous active session was safely recovered. The browser is continuing its original server-issued challenge; keep this page open for at least five minutes total.'
        : 'Your browser is solving a SHA-256 challenge. Keep this session open for at least five minutes.');
      setText('pxsDemoTime', 'Running');
      const cancelButton = document.getElementById('pxsCancelMining');
      if (cancelButton) cancelButton.hidden = false;
      setText('pxsProofStatus', 'Starting proof worker…');
      const button = document.getElementById('pxsMiningToggle');
      if (button) { button.dataset.action = 'participation-complete'; button.textContent = 'Finding proof…'; button.disabled = true; }
      startPowWorker(powChallenge, response.difficulty_bits || 16);
      toast('Proof-of-work session started.');
    } catch (e) {
      if (button?.isConnected) { button.disabled = false; button.dataset.action = 'participation-start'; button.textContent = 'Retry participation'; }
      setText('pxsMiningStatus', 'Participation session not started');
      setText('pxsProofStatus', 'Server request failed');
      setText('pxsMiningHint', e.message || 'Could not contact the PXS rewards service. Please retry.');
      toast(e.message || 'Could not start participation.');
    }
  }

  async function completeParticipation() {
    const button = document.getElementById('pxsMiningToggle');
    if (!activeSessionId) { toast('No active participation session.'); return; }
    if (!powNonce) { toast('The proof-of-work worker has not found a solution yet. Keep the session open.'); return; }
    const elapsed = sessionStartedAt ? Math.floor((Date.now() - sessionStartedAt) / 1000) : 0;
    if (elapsed < 300) {
      startMiningUiTimer();
      toast(`Your proof is ready. Keep this session open for ${Math.floor((300 - elapsed) / 60)} min ${(300 - elapsed) % 60} sec more.`);
      return;
    }
    if (button) { button.disabled = true; button.textContent = 'Verifying proof…'; }
    try {
      const response = await rewardsApi('complete', {session_id:activeSessionId, nonce:powNonce});
      const result = response?.result;
      if (!result || !response.proof_verified) throw new Error("Server did not confirm the proof-of-work result.");
      if (powWorker) powWorker.terminate();
      powWorker = null;
      activeSessionId = null; sessionStartedAt = null;
      if (miningUiTimer) { clearInterval(miningUiTimer); miningUiTimer = null; }
      powChallenge = null; powNonce = null; powHash = null;
      const awarded = Number(result?.credits_awarded || 0);
      const credited = result?.credit_status === 'credited' && awarded > 0;
      setText('pxsMiningStatus', credited ? 'Proof verified · credits awarded' : 'Proof verified · session completed');
      setText('pxsProofStatus', 'Server verified SHA-256 proof');
      setText('pxsMiningHint', `Server verified proof ${String(result.proof_hash || '').slice(0,16)}… ${credited ? `Credited ${fmt(awarded)} PXS_CREDIT.` : 'No PXS_CREDIT was issued (policy disabled or session ineligible).'} No PXS tokens were issued.`);
      setText('pxsDemoTime', `${Math.floor(Number(result?.elapsed_seconds || 0) / 60)} min ${Number(result?.elapsed_seconds || 0) % 60} sec`);
      const button = document.getElementById('pxsMiningToggle');
      if (button) { button.dataset.action = 'participation-start'; button.textContent = 'Start participation'; button.disabled = false; }
      const demoPoints = Number(response?.demo_reward?.points_awarded || 0);
      await refresh();
      toast(demoPoints > 0 ? `Proof verified. ${fmt(demoPoints)} points recorded. No PXS token was issued.` : (credited ? `Proof verified. ${fmt(awarded)} PXS_CREDIT credited.` : 'Proof verified. No points were issued because the program is inactive or the daily cap was reached.'));
    } catch (e) {
      if (/proof was not valid/i.test(String(e.message || ''))) {
        powNonce = null;
        powHash = null;
        const retryButton = document.getElementById('pxsMiningToggle');
        if (retryButton) { retryButton.dataset.action = 'participation-retry-proof'; retryButton.disabled = false; retryButton.textContent = 'Retry proof search'; }
        setText('pxsProofStatus', 'The submitted proof was rejected. Search for a fresh proof.');
      } else if (button?.isConnected) {
        const remaining = sessionStartedAt ? Math.max(0, 300 - Math.floor((Date.now() - sessionStartedAt) / 1000)) : 0;
        button.dataset.action = 'participation-complete';
        button.disabled = remaining > 0;
        button.textContent = remaining > 0 ? 'Proof ready · waiting' : 'Retry proof verification';
      }
      if (sessionStartedAt && powNonce) startMiningUiTimer();
      toast(e.message || 'Could not complete participation session.');
    }
  }
  async function retryProofSearch() {
    if (!activeSessionId || !powChallenge) { toast('No recoverable proof-of-work session. Start a new session.'); return; }
    if (powWorker) { powWorker.terminate(); powWorker = null; }
    powNonce = null;
    powHash = null;
    powHashrate = 0;
    setText('pxsProofStatus', 'Restarting proof search…');
    startPowWorker(powChallenge, 16);
  }
  async function cancelParticipation() {
    if (!activeSessionId) { toast('There is no active session to cancel.'); return; }
    const cancelButton = document.getElementById('pxsCancelMining');
    if (cancelButton) { cancelButton.disabled = true; cancelButton.textContent = 'Cancelling…'; }
    try {
      const response = await rewardsApi('cancel', {session_id: activeSessionId});
      if (!response.cancelled) throw new Error('The active session could not be cancelled. Refresh and try again.');
      if (powWorker) { powWorker.terminate(); powWorker = null; }
      if (miningUiTimer) { clearInterval(miningUiTimer); miningUiTimer = null; }
      activeSessionId = null; sessionStartedAt = null; powChallenge = null; powNonce = null; powHash = null; powHashrate = 0;
      const button = document.getElementById('pxsMiningToggle');
      if (button) { button.dataset.action = 'participation-start'; button.disabled = false; button.textContent = 'Start participation'; }
      if (cancelButton) { cancelButton.hidden = true; cancelButton.disabled = false; cancelButton.textContent = 'Cancel session'; }
      setText('pxsMiningStatus', 'Session cancelled');
      setText('pxsProofStatus', 'No active proof');
      setText('pxsMiningHint', 'The session was cancelled. Start a new participation session whenever you are ready.');
      setText('pxsDemoTime', '—');
      toast('Participation session cancelled. No reward was issued.');
    } catch (error) {
      if (cancelButton) { cancelButton.disabled = false; cancelButton.textContent = 'Cancel session'; }
      toast(error.message || 'Could not cancel the participation session.');
    }
  }
  async function claimDaily() {
    try {
      if (!await requireUser()) return;
      const response = await rewardsApi('claim_daily');
      const result = response?.result;
      if (!result) throw new Error("Rewards service did not return a claim result.");
      setText('pxsDailyClaimStatus', result?.claim_status === 'credited' ? `Claimed ${fmt(result.credits_awarded)} PXS_CREDIT.` : result?.claim_status === 'already_claimed' ? 'Your daily credit has already been claimed today.' : 'Daily claim is unavailable.');
      await refresh();
      toast(result?.claim_status === 'credited' ? 'Daily credit claim recorded.' : result?.claim_status === 'already_claimed' ? 'Daily credit already claimed today.' : 'Daily claim not available.');
    } catch (e) { toast(e.message || 'Daily claim failed.'); }
  }
  async function claimDemoDaily() {
    try {
      if (!await requireUser()) return;
      const response = await rewardsApi('demo_claim_daily');
      const result = response?.result;
      if (!result) throw new Error('Points service did not return a claim result.');
      const awarded = Number(result.points_awarded || 0);
      setText('pxsDemoClaimStatus', result.claim_status === 'credited'
        ? `Claimed ${fmt(awarded)} points for today.`
        : result.claim_status === 'already_claimed'
          ? 'Your daily points have already been claimed today.'
          : result.claim_status === 'daily_cap_reached'
            ? 'You have reached the daily points cap.'
            : 'The 90-day Community Points program is not active.');
      await refresh();
      toast(awarded > 0 ? `${fmt(awarded)} points added. These are not PXS tokens.` :
        result.claim_status === 'already_claimed' ? 'Daily points claim already used today.' : 'Daily points claim is unavailable.');
    } catch (error) { toast(error.message || 'Daily points claim failed.'); }
  }
  async function copyReferral() {
    const value = document.getElementById('pxsReferralLink')?.textContent || '';
    if (!value.startsWith('http')) { toast('Sign in to load your referral link.'); return; }
    try { await navigator.clipboard.writeText(value); toast('Referral link copied.'); }
    catch (_) { toast('Clipboard unavailable in this browser.'); }
  }
  async function signOut() {
    const {error} = await client().auth.signOut();
    if (error) { toast(error.message); return; }
    location.href = loginUrl();
  }
  async function onPageRender(page) {
    if (!client()) return;
    if (page === 'mining') {
      await refresh().catch(e => toast(e.message));
      setText('pxsMiningStatus', activeSessionId ? 'Proof-of-work session active' : 'No active proof-of-work session');
      setText('pxsMiningHint', activeSessionId ? 'An active browser proof session was recovered from the server. Keep it open for the minimum duration, then submit the proof.' : 'Start a browser SHA-256 proof-of-work participation task. This is not consensus-network mining or transferable PXS token mining.');
      if (activeSessionId && sessionStartedAt) startMiningUiTimer();
      else setText('pxsDemoTime', '—');
      const button = document.getElementById('pxsMiningToggle');
      if (button) {
        button.dataset.action = !activeSessionId ? 'participation-start' : powNonce ? 'participation-complete' : 'participation-retry-proof';
        button.textContent = !activeSessionId ? 'Start participation' : powNonce ? 'Submit proof & complete' : powWorker ? 'Finding proof…' : 'Retry proof search';
        button.disabled = Boolean(activeSessionId && !powNonce && powWorker);
      }
      const cancelButton = document.getElementById('pxsCancelMining');
      if (cancelButton) cancelButton.hidden = !activeSessionId;
    }
    if (page === 'tasks') await loadTasks();
    if (page === 'wallet') await loadWalletBindings().catch(error => toast(error.message));
    if (page === 'affiliate' || page === 'wallet' || page === 'rewards' || page === 'nodes' || page === 'analytics') await refresh().catch(e => toast(e.message));
    if (page === 'admin') {
      if (!adminAccess) { toast('Owner administration access required.'); return; }
      await adminRefresh().catch(e => { setText('pxsAdminStatus', e.message); toast(e.message); });
    }
  }
  // Handle mining controls in the capture phase. The mining view is rendered
  // dynamically by pxs-addons.js; dispatching here guarantees the authenticated
  // rewards action is not lost to another delegated click handler.
  document.addEventListener('click', async (event) => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const action = target?.closest('[data-action]')?.dataset.action;
    if (action === 'demo-claim-daily') {
      event.preventDefault();
      event.stopImmediatePropagation();
      await claimDemoDaily();
      return;
    }
    if (action === 'participation-start' || action === 'participation-complete' || action === 'participation-retry-proof' || action === 'participation-cancel') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (action === 'participation-start') await startParticipation();
      else if (action === 'participation-complete') await completeParticipation();
      else if (action === 'participation-retry-proof') await retryProofSearch();
      else await cancelParticipation();
      return;
    }
    if (action === 'pxs-signout') { event.preventDefault(); await signOut(); }
  }, true);
  async function registerNodeInterest() {
    const say = text => { const el = document.getElementById('pxsNodeInterestStatus'); if (el) el.textContent = text; };
    if (!await requireUser()) return;
    const supabaseClient = client();
    if (!supabaseClient) { say('Sign-in service unavailable. Try again later.'); return; }
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) { say('Sign in to register your interest.'); return; }
    const { error } = await supabaseClient.from('node_interest_registrations').insert({ user_id: user.id });
    if (error && error.code !== '23505') { say('Could not record your interest: ' + error.message); return; }
    say('Your interest is recorded. Nodes are not live yet; this does not assign a node or give any reward.');
  }
  window.PXSApp = {refresh,onPageRender,startParticipation,registerNodeInterest,completeParticipation,retryProofSearch,cancelParticipation,claimDaily,claimDemoDaily,copyReferral,showProfile,signOut,adminRefresh,adminSetReferralStatus,adminSetFilter,initializeAdminAccess,loadTasks,submitTask,adminReviewTaskSubmission,adminSetMemberBadge,walletChallenge,verifyWallet,loadWalletBindings,bindWallet,isAdmin:()=>adminAccess,get email(){return window.PXSAppEmail || ''}};
  if (!client()) {
    const status = document.querySelector('.footer-note span:last-child');
    if (status) status.textContent = 'Supabase not configured · account actions unavailable';
    return;
  }
  client().auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') location.href = loginUrl();
    if (session?.user?.email) window.PXSAppEmail = session.user.email;
    if (session?.user) { refresh().catch(e => toast(e.message)); initializeAdminAccess(); }
  });
  client().auth.getSession().then(({data}) => {
    if (data?.session?.user?.email) window.PXSAppEmail = data.session.user.email;
    if (data?.session) { refresh().catch(e => toast(e.message)); initializeAdminAccess(); }
  });
})();

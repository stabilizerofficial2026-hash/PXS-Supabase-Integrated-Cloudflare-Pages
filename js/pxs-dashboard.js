(() => {
  'use strict';
  const auth = window.PXSAuth;
  const toast = (message) => window.notify ? window.notify(message) : alert(message);
  const fmt = (value) => Number(value || 0).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:8});
  let summary = null;
  let activeSessionId = null;
  let sessionStartedAt = null;
  let refreshPromise = null;

  function client() { return auth?.configured ? auth.client : null; }
  function setText(id, value) { const el=document.getElementById(id); if(el) el.textContent=value; }
  function setHTML(id, value) { const el=document.getElementById(id); if(el) el.innerHTML=value; }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  async function requireUser() {
    if (!client()) { toast('Supabase is not configured.'); location.href='login.html'; return null; }
    const {data,error}=await client().auth.getUser();
    if(error || !data?.user) { toast('Please sign in to continue.'); location.href='login.html'; return null; }
    return data.user;
  }

  async function refresh() {
    if (!client()) return null;
    if (refreshPromise) return refreshPromise;
    refreshPromise=(async()=>{
      const user=await requireUser();
      if(!user) return null;
      const results=await Promise.all([
        client().rpc('get_my_px_summary'),
        client().from('participation_sessions').select('id,started_at').eq('user_id',user.id).eq('status','active').order('started_at',{ascending:false}).limit(1).maybeSingle(),
        client().from('reward_ledger').select('category,asset_type,amount,status,description,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(25),
        client().from('referrals').select('status,created_at').eq('inviter_id',user.id).order('created_at',{ascending:false}).limit(50),
        client().from('nodes').select('status').eq('owner_id',user.id),
        client().from('reward_policies').select('enabled,daily_base_credits').eq('id',1).maybeSingle()
      ]);
      for(const result of results) if(result.error) throw result.error;
      const [summaryResult,activeResult,ledgerResult,referralResult,nodeResult,policyResult]=results;
      summary=summaryResult.data || {};
      summary.ledger=ledgerResult.data || [];
      summary.referrals=referralResult.data || [];
      summary.nodes=nodeResult.data || [];
      summary.reward_policy=policyResult.data || {};
      activeSessionId=activeResult.data?.id || null;
      sessionStartedAt=activeResult.data?.started_at ? Date.parse(activeResult.data.started_at) : null;

      const profile=summary.profile || {};
      setText('pxsWalletCredits',fmt(summary.credit_balance)+' PXS_CREDIT');
      const balance=document.querySelector('.stat-featured .stat-value');
      if(balance) balance.textContent=fmt(summary.credit_balance)+' PXS_CREDIT';
      const note=document.querySelector('.stat-featured .stat-foot .muted');
      if(note) note.textContent='Off-chain participation credits';
      setText('pxsWalletTokens',fmt(summary.token_distribution_total)+' PXS');
      setText('pxsReferralLink',profile.referral_code
        ? location.origin+location.pathname.replace(/dashboard\.html$/,'login.html')+'?ref='+encodeURIComponent(profile.referral_code)
        : 'Referral code unavailable');

      const displayName=profile.display_name || 'PXS Member';
      document.querySelectorAll('.profile-btn').forEach(el=>{
        el.textContent=displayName.trim().charAt(0).toUpperCase() || 'P';
        el.setAttribute('aria-label','Account: '+displayName);
      });

      const policy=summary.reward_policy;
      const claimButton=document.getElementById('pxsDailyClaimButton');
      if(claimButton) {
        claimButton.disabled=!(policy.enabled && Number(policy.daily_base_credits)>0);
        claimButton.textContent=claimButton.disabled?'Daily claim unavailable':'Claim daily credit';
      }
      setText('pxsDailyClaimStatus',policy.enabled && Number(policy.daily_base_credits)>0
        ? 'Daily base credit policy is active: '+fmt(policy.daily_base_credits)+' PXS_CREDIT. One claim per UTC day.'
        : 'Reward policy is disabled or the daily rate is zero. No credit can currently be claimed.');

      const ledger=summary.ledger;
      if(document.getElementById('pxsRewardHistory')) {
        setHTML('pxsRewardHistory',ledger.length
          ? '<div class="pxs-data-list">'+ledger.map(row=>'<div class="pxs-info-row"><span>'+escapeHtml(row.description || row.category)+'<small>'+new Date(row.created_at).toLocaleString()+'</small></span><b>'+fmt(row.amount)+' '+escapeHtml(row.asset_type)+'</b></div>').join('')+'</div>'
          : '<div class="empty-state"><div class="empty-symbol">✧</div><b>No reward records yet</b><span>Verified ledger entries will appear here.</span></div>');
      }
      const referrals=summary.referrals;
      const stats=document.querySelectorAll('[data-referral-stat] .stat-value');
      if(stats[0]) stats[0].textContent=String(referrals.length);
      if(stats[1]) stats[1].textContent=String(referrals.filter(r=>r.status==='qualified').length);
      if(stats[2]) stats[2].textContent='0.00';
      if(stats[3]) stats[3].textContent=fmt(summary.credit_balance);
      const referralActivity=document.getElementById('pxsReferralActivity');
      if(referralActivity) referralActivity.innerHTML=referrals.length
        ? '<div class="pxs-data-list">'+referrals.map(row=>'<div class="pxs-info-row"><span>Invitation · '+new Date(row.created_at).toLocaleDateString()+'</span><b>'+escapeHtml(row.status)+'</b></div>').join('')+'</div>'
        : '<div class="empty-state"><div class="empty-symbol">♧</div><b>No referrals yet</b><span>Invitations will appear here after registration.</span></div>';
      const nodes=summary.nodes;
      setText('pxsNodeCount',nodes.length+' / 01');
      setText('pxsNodeStatus',nodes.some(n=>n.status==='active')?nodes.filter(n=>n.status==='active').length+' active':'No active nodes');
      setText('pxsNodeActivity',nodes.length?nodes.length+' registered node(s)':'No node registered');
      const updated=document.querySelector('.updated-label');
      if(updated) updated.textContent='Supabase account data';
      return summary;
    })().finally(()=>{refreshPromise=null;});
    return refreshPromise;
  }

  function showProfile(showModal) {
    if(!client()) { showModal('PXS account','<p>Supabase is not configured on this dashboard.</p>','<a class="primary-btn pxs-modal-link" href="login.html">Open login</a>'); return; }
    const profile=summary?.profile || {};
    const email=window.PXSAppEmail || 'Signed-in account';
    showModal('PXS account','<div class="pxs-profile-row"><div class="pxs-avatar">'+escapeHtml((profile.display_name || 'P').charAt(0))+'</div><div><b>'+escapeHtml(profile.display_name || 'PXS Member')+'</b><small>'+escapeHtml(email)+'</small></div></div><p>Participation credits: <strong>'+fmt(summary?.credit_balance)+' PXS_CREDIT</strong></p><p>Verified token distributions: <strong>'+fmt(summary?.token_distribution_total)+' PXS</strong></p>','<button class="primary-btn" type="button" data-action="pxs-signout">Sign out</button>');
  }

  async function startParticipation() {
    try {
      if(!await requireUser()) return;
      const {data,error}=await client().rpc('start_px_participation');
      if(error) throw error;
      activeSessionId=data;
      sessionStartedAt=Date.now();
      setText('pxsMiningStatus','Participation session active');
      setText('pxsMiningHint','Server session is active. Complete it to close the session. No mining or token issuance occurs.');
      setText('pxsDemoTime','Running');
      const button=document.getElementById('pxsMiningToggle');
      if(button) { button.dataset.action='participation-complete'; button.textContent='Complete participation'; }
      toast('Server-timed participation started.');
    } catch(e) { toast(e.message || 'Could not start participation.'); }
  }

  async function completeParticipation() {
    try {
      if(!activeSessionId) { await refresh(); }
      if(!activeSessionId) { toast('No active participation session was found.'); return; }
      const {data,error}=await client().rpc('complete_px_participation',{p_session_id:activeSessionId});
      if(error) throw error;
      const result=Array.isArray(data)?data[0]:data;
      activeSessionId=null; sessionStartedAt=null;
      setText('pxsMiningStatus',result?.credit_status==='credited'?'Session completed':'Session completed — no credits');
      setText('pxsMiningHint','Server recorded '+Number(result?.elapsed_seconds || 0)+' seconds. Awarded '+fmt(result?.credits_awarded)+' PXS_CREDIT. Token issuance: no.');
      setText('pxsDemoTime',Math.floor(Number(result?.elapsed_seconds || 0)/60)+' min '+(Number(result?.elapsed_seconds || 0)%60)+' sec');
      const button=document.getElementById('pxsMiningToggle');
      if(button) { button.dataset.action='participation-start'; button.textContent='Start participation'; }
      await refresh();
      toast('Session completed. '+fmt(result?.credits_awarded)+' PXS_CREDIT awarded.');
    } catch(e) { toast(e.message || 'Could not complete participation.'); }
  }

  async function claimDaily() {
    try {
      if(!await requireUser()) return;
      const {data,error}=await client().rpc('claim_px_daily_base');
      if(error) throw error;
      const result=Array.isArray(data)?data[0]:data;
      setText('pxsDailyClaimStatus',result?.claim_status==='credited'
        ? 'Claimed '+fmt(result.credits_awarded)+' PXS_CREDIT.'
        : result?.claim_status==='already_claimed'?'Your daily credit has already been claimed today.':'Daily claim is unavailable.');
      await refresh();
      toast(result?.claim_status==='credited'?'Daily credit claim recorded.':result?.claim_status==='already_claimed'?'Daily credit already claimed today.':'Daily claim not available.');
    } catch(e) { toast(e.message || 'Daily claim failed.'); }
  }

  async function copyReferral() {
    const value=document.getElementById('pxsReferralLink')?.textContent || '';
    if(!value.startsWith('http')) { toast('Sign in to load your referral link.'); return; }
    try { await navigator.clipboard.writeText(value); toast('Referral link copied.'); }
    catch(_) { toast('Clipboard unavailable in this browser.'); }
  }
  async function signOut() {
    const {error}=await client().auth.signOut();
    if(error) { toast(error.message); return; }
    location.href='login.html';
  }
  async function onPageRender(page) {
    if(!client()) return;
    if(page==='mining') {
      await refresh().catch(e=>toast(e.message));
      setText('pxsMiningStatus',activeSessionId?'Participation session active':'No active session');
      setText('pxsMiningHint',activeSessionId?'An active session was recovered from Supabase. Complete it to close the session.':'Start a server-timed participation session. This is not proof-of-work mining.');
      setText('pxsDemoTime',activeSessionId && sessionStartedAt?Math.max(0,Math.floor((Date.now()-sessionStartedAt)/60000))+' min elapsed':'—');
      const button=document.getElementById('pxsMiningToggle');
      if(button) { button.dataset.action=activeSessionId?'participation-complete':'participation-start'; button.textContent=activeSessionId?'Complete participation':'Start participation'; }
    }
    if(['affiliate','wallet','rewards','nodes','analytics'].includes(page)) await refresh().catch(e=>toast(e.message));
  }
  document.addEventListener('click',async event=>{
    const action=event.target.closest('[data-action]')?.dataset.action;
    if(action==='pxs-signout') { event.preventDefault(); await signOut(); }
  },true);

  window.PXSApp={refresh,onPageRender,startParticipation,completeParticipation,claimDaily,copyReferral,showProfile,signOut,get email(){return window.PXSAppEmail || '';}};
  if(!client()) {
    const status=document.querySelector('.footer-note span:last-child');
    if(status) status.textContent='Supabase not configured · account actions unavailable';
    return;
  }
  client().auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT') location.href='login.html';
    if(session?.user?.email) window.PXSAppEmail=session.user.email;
    if(session?.user) refresh().catch(e=>toast(e.message));
  });
  client().auth.getSession().then(({data})=>{
    if(data?.session?.user?.email) window.PXSAppEmail=data.session.user.email;
    if(data?.session) refresh().catch(e=>toast(e.message));
  });
})();

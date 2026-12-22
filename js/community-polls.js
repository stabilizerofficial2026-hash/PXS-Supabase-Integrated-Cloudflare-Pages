(() => {
  "use strict";
  const root=document.getElementById("communityHub");
  if(!root)return;
  const config=window.PXS_SUPABASE_CONFIG||{}, auth=window.PXSAuth;
  const list=document.getElementById("communityPolls"), form=document.getElementById("communityPollCreateForm");
  let session=null, canManage=false, busy=false;
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function api(action,values={}) {
    if(!session?.access_token)throw new Error("Sign in to view and vote in advisory polls.");
    const response=await fetch(config.rewardsUrl+"/functions/v1/pxs-community-api",{method:"POST",headers:{"Content-Type":"application/json","apikey":config.rewardsKey,"Authorization":"Bearer "+session.access_token},body:JSON.stringify({action,...values})});
    let data={};try{data=await response.json();}catch(_){}
    if(!response.ok)throw new Error(data.error||"Poll request failed.");
    return data;
  }
  function render(polls) {
    if(!list)return;
    if(!polls.length){list.innerHTML='<div class="hub-empty"><b>No advisory polls yet</b><span>New questions will appear here when the community team publishes them.</span></div>';return;}
    list.innerHTML=polls.map(p=>{
      const voted=Boolean(p.my_vote),closed=p.status!=="open",total=Number(p.total_votes||0);
      const options=(p.options||[]).map(o=>{
        const count=Number(o.vote_count||0),pct=total?Math.round(count/total*100):0,selected=p.my_vote===o.id;
        return '<div class="community-poll-option '+(selected?"selected":"")+'"><button type="button" data-poll-vote data-poll-id="'+esc(p.id)+'" data-option-id="'+esc(o.id)+'" '+((voted||closed)?"disabled":"")+' aria-pressed="'+(selected?"true":"false")+'"><span>'+esc(o.label)+'</span><b>'+count+' · '+pct+'%</b></button><div class="community-poll-track"><span style="width:'+pct+'%"></span></div></div>';
      }).join("");
      return '<article class="community-poll-card"><div class="community-poll-meta"><span class="community-poll-status '+(closed?"closed":"open")+'">'+(closed?"CLOSED":"OPEN")+'</span><span>'+total+' '+(total===1?"vote":"votes")+'</span></div><h4>'+esc(p.question)+'</h4>'+(p.description?'<p class="community-poll-description">'+esc(p.description)+'</p>':"")+'<div class="community-poll-options">'+options+'</div><div class="community-poll-foot"><span>'+(voted?"Your vote is recorded. Votes cannot be changed.":(closed?"Voting is closed.":"Choose one option to cast your vote."))+'</span>'+(canManage&&!closed?'<button type="button" class="community-poll-close" data-poll-close="'+esc(p.id)+'">Close poll</button>':"")+'</div></article>';
    }).join("");
  }
  async function refresh() {
    if(busy||!session)return;busy=true;
    try {
      const [pollData,feedData]=await Promise.all([api("polls"),(window.PXSCommunityFeed?window.PXSCommunityFeed():api("feed"))]);
      canManage=Boolean(feedData.can_moderate);
      if(form)form.hidden=!canManage;
      render(pollData.polls||[]);
    } catch(error) { if(list)list.innerHTML='<div class="hub-empty">'+esc(error.message)+'</div>'; }
    finally {busy=false;}
  }
  async function apply(next) {
    session=next||null;
    if(!session){if(form)form.hidden=true;if(list)list.innerHTML='<div class="hub-empty">Sign in to view and participate in advisory polls.</div>';return;}
    await refresh();
  }
  if(!auth?.configured||!config.rewardsUrl||!config.rewardsKey){if(list)list.textContent="Poll service configuration is unavailable.";return;}
  auth.client.auth.onAuthStateChange((_event,next)=>{apply(next);});
  auth.getSession().then(({data,error})=>{if(error)throw error;return apply(data?.session||null);}).catch(error=>{if(list)list.textContent=error.message||"Could not load polls.";});
  if(form)form.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=form.querySelector('button[type="submit"]'),values=new FormData(form);
    const options=[...form.querySelectorAll("[data-poll-option]")].map(x=>x.value.trim()).filter(Boolean);
    button.disabled=true;button.textContent="Publishing…";
    try{await api("admin_create_poll",{question:String(values.get("question")||"").trim(),description:String(values.get("description")||"").trim(),options});form.reset();await refresh();}
    catch(error){window.alert(error.message);}
    finally{button.disabled=false;button.textContent="Publish advisory poll";}
  });
  if(list)list.addEventListener("click",async event=>{
    const vote=event.target.closest("[data-poll-vote]"),close=event.target.closest("[data-poll-close]");
    try{
      if(vote){vote.disabled=true;await api("cast_poll_vote",{poll_id:vote.dataset.pollId,option_id:vote.dataset.optionId});await refresh();}
      else if(close){if(!window.confirm("Close this advisory poll? Members will no longer be able to vote."))return;await api("admin_close_poll",{poll_id:close.dataset.pollClose});await refresh();}
    }catch(error){window.alert(error.message);await refresh();}
  });
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
})();
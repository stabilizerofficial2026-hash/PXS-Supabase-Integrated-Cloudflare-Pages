(() => {
 "use strict";
 const root=document.getElementById("communityHub");if(!root)return;
 const config=window.PXS_SUPABASE_CONFIG||{},auth=window.PXSAuth;
 const list=document.getElementById("communityRecognitions"),form=document.getElementById("communityRecognitionForm");
 let session=null,canManage=false,busy=false;
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const labels={research:"Research",documentation:"Documentation",translation:"Translation",education:"Education",testing:"Product testing",community_support:"Community support"};
 async function api(action,values={}) {
  if(!session?.access_token)throw new Error("Sign in to view contributor recognition.");
  const r=await fetch(config.rewardsUrl+"/functions/v1/pxs-community-api",{method:"POST",headers:{"Content-Type":"application/json","apikey":config.rewardsKey,"Authorization":"Bearer "+session.access_token},body:JSON.stringify({action,...values})});
  let data={};try{data=await r.json();}catch(_){}
  if(!r.ok)throw new Error(data.error||"Contributor recognition request failed.");return data;
 }
 function render(records){
  if(!list)return;
  if(!records.length){list.innerHTML='<div class="hub-empty"><b>No contributor spotlights published yet</b><span>Recognitions will appear here after administrator review.</span></div>';return;}
  list.innerHTML=records.map(r=>'<article class="community-recognition-card"><div class="community-recognition-top"><span class="community-recognition-category">'+esc(labels[r.category]||"Community contribution")+'</span><span class="community-recognition-date">'+new Date(r.created_at).toLocaleDateString()+'</span></div><h4>'+esc(r.title)+'</h4><p class="community-recognition-member">Recognizing <b>'+esc(r.member_name)+'</b></p><p>'+esc(r.contribution_summary)+'</p>'+(r.evidence_url?'<a class="community-recognition-evidence" href="'+esc(r.evidence_url)+'" target="_blank" rel="noopener noreferrer">View supporting work ↗</a>':"")+(canManage?'<button type="button" class="community-recognition-hide" data-hide-recognition="'+esc(r.id)+'">Hide recognition</button>':"")+'</article>').join("");
 }
 async function refresh(){
  if(busy||!session)return;busy=true;
  try{const [data,feed]=await Promise.all([api("recognitions"),(window.PXSCommunityFeed?window.PXSCommunityFeed():api("feed"))]);canManage=Boolean(feed.can_moderate);if(form)form.hidden=!canManage;render(data.recognitions||[]);}
  catch(e){if(list)list.innerHTML='<div class="hub-empty">'+esc(e.message)+'</div>';}
  finally{busy=false;}
 }
 async function apply(next){session=next||null;if(!session){if(form)form.hidden=true;if(list)list.innerHTML='<div class="hub-empty">Sign in to view community contributor recognition.</div>';return;}await refresh();}
 if(!auth?.configured||!config.rewardsUrl||!config.rewardsKey){if(list)list.textContent="Recognition service configuration is unavailable.";return;}
 auth.client.auth.onAuthStateChange((_event,next)=>{apply(next);});
 auth.getSession().then(({data,error})=>{if(error)throw error;return apply(data?.session||null);}).catch(e=>{if(list)list.textContent=e.message||"Could not load recognition records.";});
 if(form)form.addEventListener("submit",async e=>{
  e.preventDefault();const button=form.querySelector('button[type="submit"]'),v=new FormData(form);
  button.disabled=true;button.textContent="Publishing…";
  try{await api("admin_publish_recognition",{member_uid:String(v.get("member_uid")||"").trim(),category:v.get("category"),title:String(v.get("title")||"").trim(),contribution_summary:String(v.get("contribution_summary")||"").trim(),evidence_url:String(v.get("evidence_url")||"").trim()});form.reset();window.alert("Contributor recognition published.");await refresh();}
  catch(error){window.alert(error.message);}
  finally{button.disabled=false;button.textContent="Publish recognition";}
 });
 if(list)list.addEventListener("click",async e=>{
  const button=e.target.closest("[data-hide-recognition]");if(!button)return;
  if(!window.confirm("Hide this contributor recognition from the public showcase?"))return;
  button.disabled=true;try{await api("admin_hide_recognition",{recognition_id:button.dataset.hideRecognition});await refresh();}
  catch(error){window.alert(error.message);await refresh();}
 });
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
})();
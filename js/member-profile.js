(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const status = (message, error=false) => { $("mpStatus").textContent=message; $("mpStatus").dataset.kind=error?"error":"ok"; };
  let profile=null;
  function render(p) {
    profile=p;
    $("mpNickname").value=p.nickname||"";
    $("mpCountry").value=p.country||"";
    $("mpPublicNickname").textContent=p.display_name||p.nickname||"—";
    $("mpPublicCountry").textContent=p.country||"Not set";
    $("mpUid").textContent=p.uid_number||"—";
    $("mpBadge").textContent=p.badge_name||"Copper";
    $("mpAvatar").src=p.avatar_url||"assets/icons/pxs-app-icon.svg";
    const remaining=Math.max(0,2-Number(p.avatar_upload_count||0));
    $("mpAvatarLimit").textContent=remaining===0?"No image changes remaining. Your profile image is locked.":remaining===1?"One image upload/replacement remaining.":"Two uploads available: initial image plus one replacement.";
    $("mpAvatarFile").disabled=remaining===0;
    document.querySelector(".mp-upload").classList.toggle("is-disabled",remaining===0);
    $("mpAvatarFile").title=remaining===0?"Profile image change limit reached":"Upload profile image";
  }
  async function start(){
    if(!window.PXSAuth?.configured){status("Authentication is not configured.",true);return;}
    const {data,error}=await PXSAuth.getSession();
    if(error||!data?.session){location.href="login.html";return;}
    try{render(await PXSAuth.getMemberProfile());status("Profile loaded. Email remains private.");}
    catch(e){status(e.message||"Could not load your profile.",true);}
  }
  $("mpProfileForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const nickname=$("mpNickname").value.trim(),country=$("mpCountry").value.trim();
    $("mpSave").disabled=true;
    try{
      const saved=await PXSAuth.updateMemberProfile({nickname,country});
      render(await PXSAuth.getMemberProfile());
      status(saved.syncPending
        ? "Your profile was saved. Community name sync is pending; refresh your dashboard shortly."
        : "Your public profile and community display name have been updated.");
    }catch(e){status(e.message||"Could not save profile.",true);}
    finally{$("mpSave").disabled=false;}
  });
  $("mpAvatarFile").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    event.target.disabled=true;
    try{
      const p=await PXSAuth.uploadMemberAvatar(file);
      render(p);status("Profile image saved. Remaining image changes: "+Math.max(0,2-p.avatar_upload_count)+".");
    }catch(e){status(e.message||"Could not upload profile image.",true);}
    finally{event.target.value="";event.target.disabled=Number(profile?.avatar_upload_count||0)>=2;}
  });
  start();
})();
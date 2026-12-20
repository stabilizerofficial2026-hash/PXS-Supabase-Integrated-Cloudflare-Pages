import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const AUTH_URL="https://erwampzcvcsmftfqjwyi.supabase.co";
const AUTH_KEY="sb_publishable_XWUgkual5jHLJGZ9XJQEDA_TJSAbxjs";
const REWARDS_URL=Deno.env.get("SUPABASE_URL"), KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if(!REWARDS_URL||!KEY) throw new Error("Community API environment is incomplete.");
const db=createClient(REWARDS_URL,KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const origins=["https://pxs-innovation-frontend-git.pages.dev","https://integration-a-b-hardening-cl.pxs-innovation-frontend-git.pages.dev"];
function allowed(o:string|null){if(!o)return true;if(origins.includes(o))return true;try{const u=new URL(o);return u.protocol==="https:"&&(u.hostname==="pxs-innovation-frontend-git.pages.dev"||/^[a-z0-9-]+\.pxs-innovation-frontend-git\.pages\.dev$/.test(u.hostname));}catch{return false;}}
function cors(o:string|null):HeadersInit{const h:Record<string,string>={"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};if(o&&allowed(o))h["Access-Control-Allow-Origin"]=o;return h;}
function out(v:unknown,s=200,o:string|null=null){return new Response(JSON.stringify(v),{status:s,headers:{...cors(o),"Content-Type":"application/json","Cache-Control":"no-store"}});}
const isUuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("Origin");if(origin&&!allowed(origin))return out({error:"Origin not allowed"},403,origin);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(origin)});
 if(req.method!=="POST")return out({error:"Method not allowed"},405,origin);
 const auth=req.headers.get("Authorization")||"";if(!auth.startsWith("Bearer "))return out({error:"Sign in to use the Community Hub."},401,origin);
 let b:Record<string,unknown>;try{const raw=await req.text();if(raw.length>12000) return out({error:"Request too large"},413,origin);b=JSON.parse(raw);if(!b||typeof b!=="object"||Array.isArray(b))throw 0;}catch{return out({error:"Invalid JSON body"},400,origin);}
 const a=typeof b.action==="string"?b.action:"";
 const actions=["feed","create_post","create_comment","report_content","delete_own_post","admin_reports","admin_moderate_content","admin_resolve_report"];
 if(!actions.includes(a))return out({error:"Unknown community action"},400,origin);
 if(a==="create_post"&&(typeof b.body!=="string"||b.body.trim().length<1||b.body.trim().length>2000))return out({error:"Posts must contain 1 to 2,000 characters."},400,origin);
 if(a==="create_comment"&&(!isUuid(b.post_id)||typeof b.body!=="string"||b.body.trim().length<1||b.body.trim().length>1000))return out({error:"A valid post and reply of 1 to 1,000 characters are required."},400,origin);
 if(a==="report_content"&&(!["post","comment"].includes(String(b.target_type))||!isUuid(b.target_id)||typeof b.reason!=="string"||b.reason.trim().length<10||b.reason.trim().length>500))return out({error:"A valid content target and report reason of 10 to 500 characters are required."},400,origin);
 if(a==="delete_own_post"&&!isUuid(b.post_id))return out({error:"Valid post_id required."},400,origin);
 if(a==="admin_moderate_content"&&(!["post","comment"].includes(String(b.target_type))||!isUuid(b.target_id)||!["published","hidden","removed"].includes(String(b.status))))return out({error:"Invalid moderation request."},400,origin);
 if(a==="admin_resolve_report"&&(!isUuid(b.report_id)||!["reviewed","dismissed"].includes(String(b.status))))return out({error:"Invalid report resolution."},400,origin);
 let user:any;try{const r=await fetch(AUTH_URL+"/auth/v1/user",{headers:{apikey:AUTH_KEY,Authorization:auth}});if(!r.ok)return out({error:"Your session is invalid or expired. Sign in again."},401,origin);user=await r.json();}catch{return out({error:"Authentication service unavailable."},503,origin);}
 if(!user?.id)return out({error:"Authenticated account identity is missing."},401,origin);
 const limits:Record<string,number>={feed:40,create_post:5,create_comment:12,report_content:5,delete_own_post:8,admin_reports:30,admin_moderate_content:20,admin_resolve_report:20};
 const {data:permitted,error:limitError}=await db.rpc("pxs_consume_api_rate_limit",{p_user_id:user.id,p_action:"community_"+a,p_window_seconds:60,p_limit:limits[a]});
 if(limitError)return out({error:"Community request protection is temporarily unavailable."},503,origin);if(!permitted)return out({error:"Too many requests. Please wait and try again."},429,origin);
 let memberProfile:any;
 try{
  const memberResponse=await fetch(`${AUTH_URL}/rest/v1/member_profiles?id=eq.${encodeURIComponent(user.id)}&select=nickname,country,uid_number,badge_name,avatar_url`,{headers:{apikey:AUTH_KEY,Authorization:auth,Accept:"application/json"}});
  if(!memberResponse.ok)return out({error:"Could not load your public member identity."},503,origin);
  const memberRows=await memberResponse.json();
  memberProfile=Array.isArray(memberRows)?memberRows[0]:undefined;
 }catch{return out({error:"Member identity service unavailable."},503,origin);}
 if(!memberProfile?.nickname||!memberProfile?.uid_number)return out({error:"Your member profile is not ready. Please refresh your profile and try again."},409,origin);
 const display=String(memberProfile.nickname).trim().slice(0,24)||"PXS Member";
 const {error:profileError}=await db.from("profiles").upsert({
  id:user.id,display_name:display,nickname:memberProfile.nickname,country:memberProfile.country??null,
  uid_number:memberProfile.uid_number,badge_name:memberProfile.badge_name||"Copper",avatar_url:memberProfile.avatar_url??null
 },{onConflict:"id"});
 if(profileError)return out({error:"Could not synchronize your community identity."},503,origin);
 const admin=async()=>{const {data,error}=await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();if(error)throw error;return !!data&&["owner","admin"].includes(data.role);};
 const names=async(ids:string[])=>{const u=[...new Set(ids)];if(!u.length)return new Map();const {data,error}=await db.from("profiles").select("id,display_name").in("id",u);if(error)throw error;return new Map((data||[]).map(p=>[p.id,p.display_name||"PXS Member"]));};
 try{
  if(a.startsWith("admin_")){
   if(!(await admin()))return out({error:"Owner or administrator access is required."},403,origin);
   if(a==="admin_reports"){const {data,error}=await db.from("community_reports").select("id,reporter_id,target_type,target_id,reason,status,created_at").eq("status","open").order("created_at",{ascending:false}).limit(100);if(error)throw error;const rows=data||[],n=await names(rows.map(x=>x.reporter_id));return out({reports:rows.map(x=>({...x,reporter_name:n.get(x.reporter_id)||"PXS Member"}))},200,origin);}
   if(a==="admin_moderate_content"){const {data,error}=await db.rpc("pxs_moderate_community_content",{p_actor_id:user.id,p_target_type:String(b.target_type),p_target_id:b.target_id,p_status:String(b.status),p_reason:"Community content moderation"});if(error){if(String(error.message||"").includes("Content not found"))return out({error:"Content not found."},404,origin);throw error;}const result=Array.isArray(data)?data[0]:null;if(!result)return out({error:"Moderation returned no result."},500,origin);return out({moderated:result,token_issued:false},200,origin);}
   if(a==="admin_resolve_report"){const {data,error}=await db.from("community_reports").update({status:b.status,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",b.report_id).eq("status","open").select("id,status").maybeSingle();if(error)throw error;if(!data)return out({error:"Report not found or already resolved."},409,origin);const {error:auditError}=await db.from("admin_audit_log").insert({actor_id:user.id,action:"community_report_"+String(b.status),target_type:"community_report",target_id:String(b.report_id),reason:"Community report review"});if(auditError)throw auditError;return out({report:data},200,origin);}
  }
  if(a==="feed"){const {data,error}=await db.from("community_posts").select("id,user_id,body,status,created_at").eq("status","published").order("created_at",{ascending:false}).limit(50);if(error)throw error;const posts=data||[],ids=posts.map(x=>x.id);const {data:comments,error:ce}=ids.length?await db.from("community_comments").select("id,post_id,user_id,body,created_at").in("post_id",ids).eq("status","published").order("created_at",{ascending:true}).limit(500):{data:[],error:null};if(ce)throw ce;const n=await names([...posts.map(x=>x.user_id),...(comments||[]).map(x=>x.user_id)]),group=new Map<string,any[]>();for(const c of comments||[]){const list=group.get(c.post_id)||[];list.push({...c,member_name:n.get(c.user_id)||"PXS Member"});group.set(c.post_id,list);}return out({posts:posts.map(p=>({...p,member_name:n.get(p.user_id)||"PXS Member",comments:group.get(p.id)||[]})),refreshed_at:new Date().toISOString()},200,origin);}
  if(a==="create_post"){const {data,error}=await db.from("community_posts").insert({user_id:user.id,body:String(b.body).trim()}).select("id,user_id,body,status,created_at").single();if(error)throw error;return out({post:{...data,member_name:display,comments:[]},token_issued:false},201,origin);}
  if(a==="create_comment"){const {data:parent,error:pe}=await db.from("community_posts").select("id").eq("id",b.post_id).eq("status","published").maybeSingle();if(pe)throw pe;if(!parent)return out({error:"This post is unavailable for replies."},404,origin);const {data,error}=await db.from("community_comments").insert({post_id:b.post_id,user_id:user.id,body:String(b.body).trim()}).select("id,post_id,user_id,body,created_at").single();if(error)throw error;return out({comment:{...data,member_name:display},token_issued:false},201,origin);}
  if(a==="report_content"){const {data,error}=await db.rpc("pxs_create_community_report",{p_reporter_id:user.id,p_target_type:String(b.target_type),p_target_id:b.target_id,p_reason:String(b.reason).trim()});if(error){if(String(error.message||"").includes("Reported content is unavailable"))return out({error:"Reported content is no longer available."},404,origin);throw error;}const result=Array.isArray(data)?data[0]:null;if(!result)return out({error:"Report could not be recorded."},500,origin);return out({report:{id:result.report_id,status:result.report_status,created_at:result.created_at},already_reported:result.already_exists},result.already_exists?200:201,origin);}
  if(a==="delete_own_post"){const {data,error}=await db.from("community_posts").update({status:"removed"}).eq("id",b.post_id).eq("user_id",user.id).eq("status","published").select("id,status").maybeSingle();if(error)throw error;if(!data)return out({error:"Your post was not found or is unavailable."},404,origin);return out({post:data},200,origin);}
  return out({error:"Unsupported community action."},400,origin);
 }catch(e){console.error("Community API failure",e);return out({error:"The Community Hub could not complete this request. Please try again."},500,origin);}
});
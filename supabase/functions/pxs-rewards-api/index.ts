import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyMessage } from "npm:ethers@6.13.4";

const AUTH_URL = "https://erwampzcvcsmftfqjwyi.supabase.co";
const AUTH_PUBLIC_KEY = "sb_publishable_XWUgkual5jHLJGZ9XJQEDA_TJSAbxjs";
const REWARDS_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!REWARDS_URL || !SERVICE_KEY) throw new Error("Rewards service environment is incomplete.");

const DEFAULT_ORIGINS = [
  "https://pxs-innovation-frontend-git.pages.dev",
  "https://integration-a-b-hardening-cl.pxs-innovation-frontend-git.pages.dev"
];
const ALLOWED_ORIGINS = (Deno.env.get("PXS_ALLOWED_ORIGINS") || DEFAULT_ORIGINS.join(","))
  .split(",").map((value) => value.trim()).filter(Boolean);
const db = createClient(REWARDS_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  // Cloudflare Pages creates a unique hostname for each preview deployment.
  // Allow only HTTPS hosts belonging to this exact Pages project, not arbitrary origins.
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" &&
      (parsed.hostname === "pxs-innovation-frontend-git.pages.dev" ||
       /^[a-z0-9-]+\.pxs-innovation-frontend-git\.pages\.dev$/.test(parsed.hostname));
  } catch {
    return false;
  }
}

function corsHeaders(origin: string | null): HeadersInit {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
  if (origin && isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(body: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" }
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  const cors = corsHeaders(origin);
  if (origin && !isAllowedOrigin(origin)) return json({ error: "Origin not allowed" }, 403, origin);
  if (req.method === "OPTIONS") {
    if (!origin) return new Response(null, { status: 204, headers: cors });
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401, origin);

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 4096) return json({ error: "Request too large" }, 413, origin);
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Invalid body");
  } catch {
    return json({ error: "Invalid JSON body" }, 400, origin);
  }

  const action = typeof body.action === "string" ? body.action : "";
  const allowedActions = new Set(["dashboard", "start", "complete", "cancel", "claim_daily", "tasks_list", "task_submit", "wallet_challenge", "wallet_verify", "wallet_status", "admin_overview", "admin_list_referrals", "admin_qualify_referral", "admin_reject_referral", "admin_list_task_submissions", "admin_review_task_submission", "admin_list_members", "admin_set_member_badge", "sync_profile", "demo_claim_daily"]);
  if (!allowedActions.has(action)) return json({ error: "Unknown action" }, 400, origin);
  if ((action === "admin_qualify_referral" || action === "admin_reject_referral") &&
      (typeof body.referral_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.referral_id))) {
    return json({ error: "Valid referral_id is required" }, 400, origin);
  }
  if (action === "admin_reject_referral" && (typeof body.reason !== "string" || body.reason.trim().length < 5 || body.reason.trim().length > 500)) {
    return json({ error: "A rejection reason of 5 to 500 characters is required" }, 400, origin);
  }
  if (action === "admin_set_member_badge" &&
      (typeof body.member_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.member_id) ||
       !["Copper", "Bronze", "Silver", "Gold", "Diamond", "Platinum"].includes(String(body.badge)) ||
       typeof body.reason !== "string" || body.reason.trim().length < 5 || body.reason.trim().length > 500)) {
    return json({ error: "A valid member, badge and reason (5–500 characters) are required" }, 400, origin);
  }
  if (action === "task_submit" &&
      (typeof body.task_code !== "string" || !/^[a-z0-9_]{3,48}$/.test(body.task_code) ||
       typeof body.response !== "string" || body.response.trim().length < 1 || body.response.length > 1000)) {
    return json({ error: "A valid task code and response (1–1000 characters) are required" }, 400, origin);
  }
  if (action === "admin_review_task_submission" &&
      (typeof body.submission_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.submission_id) ||
       !["approved", "rejected"].includes(String(body.status)))) {
    return json({ error: "A valid submission_id and review status are required" }, 400, origin);
  }
  if (action === "wallet_challenge" &&
      (typeof body.wallet_address !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(body.wallet_address) ||
       !Number.isSafeInteger(body.chain_id) || Number(body.chain_id) <= 0 || !origin)) {
    return json({ error: "A valid EVM wallet, chain ID and browser origin are required" }, 400, origin);
  }
  if (action === "wallet_verify" &&
      (typeof body.challenge_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.challenge_id) ||
       typeof body.signature !== "string" || !/^0x[0-9a-fA-F]{130}$/.test(body.signature) || !origin)) {
    return json({ error: "A valid wallet challenge and 65-byte EIP-191 signature are required" }, 400, origin);
  }
  if ((action === "complete" || action === "cancel") &&
      (typeof body.session_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.session_id))) {
    return json({ error: "Valid session_id is required" }, 400, origin);
  }

  // Validate the A-issued access token and derive identity only from the verified response.
  let user: Record<string, any>;
  try {
    const authResponse = await fetch(`${AUTH_URL}/auth/v1/user`, {
      headers: { apikey: AUTH_PUBLIC_KEY, Authorization: authHeader }
    });
    if (!authResponse.ok) return json({ error: "Invalid or expired PXS session" }, 401, origin);
    user = await authResponse.json();
  } catch {
    return json({ error: "Authentication service unavailable" }, 503, origin);
  }
  if (!user?.id) return json({ error: "Authenticated user identity missing" }, 401, origin);

  // Atomic per-user/action rate limit in B. Fail closed if the limiter is unavailable.
  const actionLimits: Record<string, number> = {
    dashboard: 60,
    sync_profile: 10,
    start: 5,
    complete: 5,
    cancel: 5,
    claim_daily: 3,
    admin_overview: 30,
    admin_list_referrals: 30,
    admin_qualify_referral: 10,
    admin_reject_referral: 10,
    tasks_list: 30,
    task_submit: 5,
    admin_list_task_submissions: 30,
    admin_review_task_submission: 10,
    admin_list_members: 20,
    admin_set_member_badge: 5,
    wallet_challenge: 5,
    wallet_verify: 5,
    wallet_status: 30,
    demo_claim_daily: 3
  };
  const { data: allowed, error: rateLimitError } = await db.rpc("pxs_consume_api_rate_limit", {
    p_user_id: user.id,
    p_action: action,
    p_window_seconds: 60,
    p_limit: actionLimits[action]
  });
  if (rateLimitError) return json({ error: "Request protection is temporarily unavailable" }, 503, origin);
  if (!allowed) return json({ error: "Too many requests. Please try again shortly." }, 429, origin);

  // Administrative actions are authorized only by a server-side B role lookup.
  // The actor UUID comes exclusively from Supabase A's verified /auth/v1/user response.
  if (action.startsWith("admin_")) {
    const { data: roleRow, error: roleError } = await db
      .from("admin_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    if (roleError) return json({ error: "Could not verify administrator permissions" }, 503, origin);
    if (!roleRow || !["owner", "admin"].includes(roleRow.role)) {
      return json({ error: "Administrator access required" }, 403, origin);
    }

    try {
      if (action === "admin_overview") {
        const [policyResult, countsResult, recentAuditResult] = await Promise.all([
          db.from("reward_policies").select("enabled,daily_base_credits,participation_credits_per_minute,referral_credits_per_qualified,max_daily_credits,min_session_seconds,max_session_seconds,updated_at").eq("id", 1).maybeSingle(),
          Promise.all([
            db.from("profiles").select("id", { count: "exact", head: true }),
            db.from("referrals").select("id", { count: "exact", head: true }),
            db.from("referrals").select("id", { count: "exact", head: true }).eq("status", "registered"),
            db.from("referrals").select("id", { count: "exact", head: true }).eq("status", "qualified"),
            db.from("referrals").select("id", { count: "exact", head: true }).eq("status", "rejected"),
            db.from("reward_ledger").select("id", { count: "exact", head: true }).eq("asset_type", "PXS_TOKEN")
          ]),
          db.from("admin_audit_log").select("actor_id,action,target_type,target_id,reason,created_at").order("created_at", { ascending: false }).limit(20)
        ]);
        if (policyResult.error || countsResult.some((x) => x.error) || recentAuditResult.error) {
          return json({ error: "Could not load administration overview" }, 500, origin);
        }
        const [profiles, referrals, registered, qualified, rejected, tokenLedger] = countsResult;
        return json({
          overview: {
            policy: policyResult.data,
            counts: {
              profiles: profiles.count ?? 0,
              referrals: referrals.count ?? 0,
              registered_referrals: registered.count ?? 0,
              qualified_referrals: qualified.count ?? 0,
              rejected_referrals: rejected.count ?? 0,
              token_ledger_entries: tokenLedger.count ?? 0
            },
            recent_audit: recentAuditResult.data ?? []
          },
          token_distribution_enabled: false
        }, 200, origin);
      }

      if (action === "admin_list_members") {
        const response = await fetch(
          `${AUTH_URL}/rest/v1/member_profiles?select=id,nickname,display_name,country,uid_number,badge_name,avatar_url,created_at,updated_at&order=created_at.desc&limit=200`,
          { headers: { apikey: AUTH_PUBLIC_KEY, Authorization: authHeader, Accept: "application/json" } }
        );
        if (!response.ok) return json({ error: "Could not load canonical member profiles" }, 503, origin);
        const members = await response.json();
        return json({ members: Array.isArray(members) ? members : [] }, 200, origin);
      }

      if (action === "admin_set_member_badge") {
        const response = await fetch(`${AUTH_URL}/rest/v1/rpc/pxs_admin_set_member_badge`, {
          method: "POST",
          headers: { apikey: AUTH_PUBLIC_KEY, Authorization: authHeader, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ p_member_id: body.member_id, p_badge: body.badge, p_reason: String(body.reason).trim() })
        });
        if (!response.ok) {
          const detail = await response.text().catch(() => "");
          if (response.status === 403 || detail.includes("Administrator access required")) return json({ error: "Administrator access required" }, 403, origin);
          if (response.status === 404 || detail.includes("Member profile not found")) return json({ error: "Member profile not found" }, 404, origin);
          return json({ error: "Could not save member badge. Please verify the member and try again." }, 400, origin);
        }
        const result = await response.json();
        const updatedMember = Array.isArray(result) ? result[0] : result;
        const canonicalResponse = await fetch(
          `${AUTH_URL}/rest/v1/member_profiles?id=eq.${encodeURIComponent(String(body.member_id))}&select=id,nickname,display_name,country,uid_number,badge_name,avatar_url`,
          { headers: { apikey: AUTH_PUBLIC_KEY, Authorization: authHeader, Accept: "application/json" } }
        );
        if (!canonicalResponse.ok) return json({ error: "Badge was saved, but the community profile mirror could not be refreshed." }, 503, origin);
        const canonicalRows = await canonicalResponse.json();
        const canonical = Array.isArray(canonicalRows) ? canonicalRows[0] : null;
        if (canonical) {
          const { error: mirrorError } = await db.from("profiles").update({
            display_name: canonical.display_name || canonical.nickname,
            nickname: canonical.nickname,
            country: canonical.country ?? null,
            uid_number: canonical.uid_number,
            badge_name: canonical.badge_name,
            avatar_url: canonical.avatar_url ?? null
          }).eq("id", canonical.id);
          if (mirrorError) return json({ error: "Badge was saved, but the community profile mirror could not be refreshed." }, 503, origin);
        }
        return json({ member: updatedMember, audit_recorded: true, community_mirror_refreshed: Boolean(canonical) }, 200, origin);
      }

      if (action === "admin_list_task_submissions") {
        const { data: submissions, error: submissionsError } = await db.from("task_submissions")
          .select("id,user_id,task_id,response,status,submitted_at,review_note,credits_awarded")
          .order("submitted_at", { ascending: false }).limit(100);
        if (submissionsError) return json({ error: "Could not load task submissions" }, 500, origin);
        const rows = submissions ?? [];
        const taskIds = [...new Set(rows.map((row) => row.task_id))];
        const userIds = [...new Set(rows.map((row) => row.user_id))];
        const [taskResult, profileResult] = await Promise.all([
          taskIds.length ? db.from("earning_tasks").select("id,task_code,title").in("id", taskIds) : Promise.resolve({data:[],error:null}),
          userIds.length ? db.from("profiles").select("id,display_name").in("id", userIds) : Promise.resolve({data:[],error:null})
        ]);
        if (taskResult.error || profileResult.error) return json({ error: "Could not load task review details" }, 500, origin);
        const taskMap = new Map((taskResult.data ?? []).map((task) => [task.id, task]));
        const profileMap = new Map((profileResult.data ?? []).map((profile) => [profile.id, profile]));
        return json({ submissions: rows.map((row) => ({
          ...row, task: taskMap.get(row.task_id) ?? null,
          member: profileMap.get(row.user_id) ?? null
        })) }, 200, origin);
      }

      if (action === "admin_review_task_submission") {
        const note = typeof body.note === "string" ? body.note.trim() : null;
        if (note && note.length > 500) return json({ error: "Review note must be 500 characters or fewer" }, 400, origin);
        const { data: submissionOwner, error: ownerError } = await db.from("task_submissions")
          .select("user_id").eq("id", body.submission_id).maybeSingle();
        if (ownerError || !submissionOwner) return json({ error: "Could not load task submission owner" }, 404, origin);
        const { data, error } = await db.rpc("pxs_review_task_submission", {
          p_actor_id: user.id, p_submission_id: body.submission_id,
          p_status: body.status, p_note: note || null
        });
        if (error) {
          const message = String(error.message || "");
          if (message.includes("Task submission not found")) return json({ error: "Task submission not found" }, 404, origin);
          if (message.includes("Only submitted")) return json({ error: "This submission has already been reviewed" }, 409, origin);
          return json({ error: "Could not save task review" }, 400, origin);
        }
        const result = Array.isArray(data) ? data[0] : null;
        let demoReward = null;
        if (body.status === "approved") {
          const { data: awardRows, error: awardError } = await db.rpc("pxs_demo_award_event", {
            p_user_id: submissionOwner.user_id, p_event_type: "task", p_reference_id: body.submission_id
          });
          if (awardError) return json({ error: "Task was approved, but points could not be recorded. Contact support with this submission ID." }, 503, origin);
          demoReward = Array.isArray(awardRows) ? awardRows[0] : null;
        }
        return json({ review: result, demo_reward: demoReward, token_issued: false }, 200, origin);
      }

      if (action === "admin_list_referrals") {
        const status = typeof body.status === "string" ? body.status : "all";
        if (!["all", "registered", "qualified", "rejected"].includes(status)) {
          return json({ error: "Invalid referral status filter" }, 400, origin);
        }
        let query = db.from("referrals")
          .select("id,inviter_id,invitee_id,status,qualified_at,created_at")
          .order("created_at", { ascending: false })
          .limit(100);
        if (status !== "all") query = query.eq("status", status);
        const { data, error } = await query;
        if (error) return json({ error: "Could not load referrals" }, 500, origin);
        const rows = data ?? [];
        const ids = [...new Set(rows.flatMap((r) => [r.inviter_id, r.invitee_id]))];
        const { data: people, error: peopleError } = ids.length
          ? await db.from("profiles").select("id,display_name,referral_code").in("id", ids)
          : { data: [], error: null };
        if (peopleError) return json({ error: "Could not load referral account details" }, 500, origin);
        const profileMap = new Map((people ?? []).map((p) => [p.id, p]));
        return json({
          referrals: rows.map((r) => ({
            ...r,
            inviter: profileMap.get(r.inviter_id) ?? null,
            invitee: profileMap.get(r.invitee_id) ?? null
          }))
        }, 200, origin);
      }

      const referralId = String(body.referral_id);
      const { data: referral, error: referralError } = await db
        .from("referrals")
        .select("id,inviter_id,invitee_id,status,qualified_at,created_at")
        .eq("id", referralId)
        .maybeSingle();
      if (referralError) return json({ error: "Could not load referral record" }, 500, origin);
      if (!referral) return json({ error: "Referral not found" }, 404, origin);

      const targetStatus = action === "admin_qualify_referral" ? "qualified" : "rejected";
      const reason = action === "admin_reject_referral" ? String(body.reason).trim() : null;
      const { data: statusRows, error: statusError } = await db.rpc("pxs_admin_set_referral_status", {
        p_actor_id: user.id,
        p_referral_id: referralId,
        p_status: targetStatus,
        p_reason: reason
      });
      if (statusError) {
        const message = String(statusError.message || "");
        if (message.includes("Referral not found")) return json({ error: "Referral not found" }, 404, origin);
        if (message.includes("Only registered referrals")) return json({ error: "Only registered referrals can change status" }, 409, origin);
        if (message.includes("Administrator access required")) return json({ error: "Administrator access required" }, 403, origin);
        return json({ error: "Could not update referral status and audit log" }, 400, origin);
      }
      const statusResult = Array.isArray(statusRows) ? statusRows[0] : null;
      if (!statusResult) return json({ error: "Referral status update returned no record" }, 500, origin);
      let demoReward = null;
      if (targetStatus === "qualified" && statusResult.status === "qualified") {
        const { data: awardRows, error: awardError } = await db.rpc("pxs_demo_award_event", {
          p_user_id: statusResult.inviter_id, p_event_type: "referral", p_reference_id: referralId
        });
        if (awardError) return json({ error: "Referral was qualified, but points could not be recorded. Contact support with this referral ID." }, 503, origin);
        demoReward = Array.isArray(awardRows) ? awardRows[0] : null;
      }
      return json({
        referral: statusResult,
        unchanged: !statusResult.changed,
        credits_issued: 0,
        demo_reward: demoReward,
        token_issued: false
      }, 200, origin);
    } catch {
      return json({ error: "Administration service temporarily unavailable" }, 503, origin);
    }
  }

  // A is canonical for profile identity and referral attribution. Read the caller's
  // own row through A's RLS-protected REST endpoint; never trust editable metadata
  // for inviter attribution.
  let authProfile: { referral_code?: string; referred_by?: string | null } | undefined;
  let memberProfile: { nickname?: string; display_name?: string; country?: string | null; uid_number?: string; badge_name?: string; avatar_url?: string | null } | undefined;
  try {
    const [profileResponse, memberResponse] = await Promise.all([
      fetch(`${AUTH_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=referral_code,referred_by`, {
        headers: { apikey: AUTH_PUBLIC_KEY, Authorization: authHeader, Accept: "application/json" }
      }),
      fetch(`${AUTH_URL}/rest/v1/member_profiles?id=eq.${encodeURIComponent(user.id)}&select=nickname,display_name,country,uid_number,badge_name,avatar_url`, {
        headers: { apikey: AUTH_PUBLIC_KEY, Authorization: authHeader, Accept: "application/json" }
      })
    ]);
    if (!profileResponse.ok || !memberResponse.ok) return json({ error: "Could not synchronize account identity" }, 503, origin);
    const [profileRows, memberRows] = await Promise.all([profileResponse.json(), memberResponse.json()]);
    authProfile = Array.isArray(profileRows) ? profileRows[0] : undefined;
    memberProfile = Array.isArray(memberRows) ? memberRows[0] : undefined;
    if (!authProfile?.referral_code || !memberProfile?.nickname || !memberProfile?.uid_number) {
      return json({ error: "Account identity is not ready. Refresh your member profile and try again." }, 409, origin);
    }
  } catch {
    return json({ error: "Account identity service unavailable" }, 503, origin);
  }

  // Project A is authoritative for public identity and referral attribution.
  // Never publish editable auth metadata or an email-derived display name.
  const displayName = memberProfile.display_name || memberProfile.nickname;
  const referredBy = authProfile.referred_by && authProfile.referred_by !== user.id
    ? authProfile.referred_by : null;

  const { error: profileError } = await db.from("profiles").upsert(
    {
      id: user.id,
      display_name: displayName,
      nickname: memberProfile.nickname,
      country: memberProfile.country ?? null,
      uid_number: memberProfile.uid_number,
      badge_name: memberProfile.badge_name || "Copper",
      avatar_url: memberProfile.avatar_url ?? null,
      referral_code: authProfile.referral_code,
      referred_by: referredBy,
      ...(user.created_at && !Number.isNaN(Date.parse(user.created_at))
        ? { created_at: new Date(user.created_at).toISOString() }
        : {})
    },
    { onConflict: "id" }
  );
  if (profileError) return json({ error: "Could not initialize rewards profile" }, 500, origin);
  if (action === "sync_profile") return json({ profile_synced: true, nickname: displayName }, 200, origin);

  // A's auth trigger has already resolved the invite code to an inviter UUID.
  // Mirror that verified relationship to B exactly once per invitee.
  if (referredBy) {
    // The inviter may not have opened B yet. Create a minimal placeholder so
    // the referral FK is valid; the inviter's next authenticated request
    // replaces this generated code with their canonical A referral code.
    const { error: inviterProfileError } = await db.from("profiles").upsert(
      { id: referredBy, display_name: "PXS Member" },
      { onConflict: "id", ignoreDuplicates: true }
    );
    if (inviterProfileError) return json({ error: "Could not synchronize referral owner" }, 500, origin);

    const { error: referralError } = await db.from("referrals").upsert(
      { inviter_id: referredBy, invitee_id: user.id },
      { onConflict: "invitee_id", ignoreDuplicates: true }
    );
    if (referralError) return json({ error: "Could not synchronize referral record" }, 500, origin);
  }

  try {
    if (action === "demo_claim_daily") {
      const { data, error } = await db.rpc("pxs_demo_claim_daily", { p_user_id: user.id });
      if (error) return json({ error: "Daily points claim failed" }, 400, origin);
      return json({ result: Array.isArray(data) ? data[0] : null, asset_type: "DEMO_POINTS", token_issued: false }, 200, origin);
    }
    if (action === "wallet_status") {
      const { data, error } = await db.from("wallet_bindings")
        .select("id,wallet_address,chain_id,verification_method,verified_at,is_primary")
        .eq("user_id", user.id).order("verified_at", { ascending: false });
      if (error) return json({ error: "Could not load verified wallet bindings" }, 500, origin);
      return json({ wallets: data ?? [], token_issued: false }, 200, origin);
    }
    if (action === "wallet_challenge") {
      const walletAddress = String(body.wallet_address).toLowerCase();
      const chainId = Number(body.chain_id);
      const nonceBytes = new Uint8Array(32);
      crypto.getRandomValues(nonceBytes);
      const nonce = Array.from(nonceBytes, (value) => value.toString(16).padStart(2, "0")).join("");
      const issuedAt = new Date();
      const expiresAt = new Date(issuedAt.getTime() + 5 * 60 * 1000);
      const message = [
        "PXS Wallet Ownership Verification",
        `Domain: ${new URL(origin!).host}`,
        `URI: ${origin}`,
        `Account: ${user.id}`,
        `Wallet: ${walletAddress}`,
        `Chain ID: ${chainId}`,
        `Nonce: ${nonce}`,
        `Issued At: ${issuedAt.toISOString()}`,
        `Expiration Time: ${expiresAt.toISOString()}`,
        "Purpose: Link this wallet to your PXS account. This signature does not authorize token transfers."
      ].join("\n");
      const { data, error } = await db.from("wallet_binding_challenges").insert({
        user_id: user.id, wallet_address: walletAddress, chain_id: chainId,
        origin, nonce, message, expires_at: expiresAt.toISOString()
      }).select("id,expires_at").single();
      if (error) return json({ error: "Could not create a wallet verification challenge" }, 500, origin);
      return json({ challenge_id: data.id, message, expires_at: data.expires_at, wallet_address: walletAddress, chain_id: chainId }, 200, origin);
    }
    if (action === "wallet_verify") {
      const { data: challenge, error: challengeError } = await db.from("wallet_binding_challenges")
        .select("id,user_id,wallet_address,chain_id,origin,nonce,message,expires_at,consumed_at")
        .eq("id", body.challenge_id).eq("user_id", user.id).maybeSingle();
      if (challengeError) return json({ error: "Could not load wallet challenge" }, 500, origin);
      if (!challenge || challenge.consumed_at || Date.parse(challenge.expires_at) <= Date.now() || challenge.origin !== origin) {
        return json({ error: "Wallet challenge is invalid, expired, or already used. Request a new challenge." }, 409, origin);
      }
      let recoveredAddress: string;
      try { recoveredAddress = verifyMessage(challenge.message, String(body.signature)).toLowerCase(); }
      catch { return json({ error: "Wallet signature could not be verified" }, 400, origin); }
      if (recoveredAddress !== challenge.wallet_address) return json({ error: "Signature does not match the requested wallet address" }, 403, origin);
      const { data, error } = await db.rpc("pxs_bind_verified_wallet", {
        p_challenge_id: challenge.id, p_user_id: user.id,
        p_wallet_address: challenge.wallet_address, p_chain_id: challenge.chain_id,
        p_nonce: challenge.nonce, p_origin: challenge.origin, p_verification_method: "eip191"
      });
      if (error) {
        const message = String(error.message || "");
        if (message.includes("already linked") || message.includes("Wallet binding conflict")) return json({ error: "This wallet is already linked to another PXS account." }, 409, origin);
        if (message.includes("invalid, expired, consumed")) return json({ error: "Wallet challenge expired or was already used. Request a new challenge." }, 409, origin);
        return json({ error: "Could not save verified wallet binding" }, 400, origin);
      }
      const binding = Array.isArray(data) ? data[0] : null;
      return json({ wallet: binding, verified: true, token_issued: false, transaction_sent: false }, 200, origin);
    }
    if (action === "tasks_list") {
      const [taskResult, submissionResult, demoConfigResult] = await Promise.all([
        db.from("earning_tasks").select("id,task_code,title,description,task_type,instructions,quiz_question,reward_credits")
          .eq("is_active", true).order("created_at", { ascending: true }),
        db.from("task_submissions").select("id,task_id,status,credits_awarded,submitted_at,review_note")
          .eq("user_id", user.id).order("submitted_at", { ascending: false }),
        db.from("demo_program_config").select("enabled,starts_at,ends_at,quiz_points,feedback_points").eq("id", 1).maybeSingle()
      ]);
      if (taskResult.error || submissionResult.error || demoConfigResult.error) return json({ error: "Could not load tasks" }, 500, origin);
      const submissionMap = new Map((submissionResult.data ?? []).map((item) => [item.task_id, item]));
      const demoConfig = demoConfigResult.data;
      const demoActive = Boolean(demoConfig?.enabled && demoConfig.starts_at && demoConfig.ends_at &&
        Date.parse(demoConfig.starts_at) <= Date.now() && Date.parse(demoConfig.ends_at) > Date.now());
      return json({ tasks: (taskResult.data ?? []).map((task) => ({
        ...task, submission: submissionMap.get(task.id) ?? null,
        demo_points: demoActive ? Number(task.task_type === "quiz" ? demoConfig?.quiz_points ?? 0 : demoConfig?.feedback_points ?? 0) : 0
      })), demo_program_active: demoActive, rewards_enabled: demoActive, token_issued: false }, 200, origin);
    }
    if (action === "task_submit") {
      const { data, error } = await db.rpc("pxs_submit_task", {
        p_user_id: user.id, p_task_code: body.task_code, p_response: body.response
      });
      if (error) {
        const message = String(error.message || "");
        if (message.includes("Incorrect answer")) return json({ error: "Incorrect answer. Review the PXS information and try again." }, 400, origin);
        if (message.includes("already")) return json({ error: "This task has already been recorded for your account." }, 409, origin);
        return json({ error: message.includes("characters") ? message : "Could not record this task submission" }, 400, origin);
      }
      const result = Array.isArray(data) ? data[0] : null;
      let demoReward = null;
      if (result?.submission_status === "approved" && result?.submission_id) {
        const { data: awardRows, error: awardError } = await db.rpc("pxs_demo_award_event", {
          p_user_id: user.id, p_event_type: "task", p_reference_id: result.submission_id
        });
        if (awardError) return json({ error: "Task was recorded, but points could not be recorded. Please refresh and contact support if this persists." }, 503, origin);
        demoReward = Array.isArray(awardRows) ? awardRows[0] : null;
      }
      return json({ submission: result, demo_reward: demoReward, token_issued: false }, 200, origin);
    }
    if (action === "dashboard") {
      const { data, error } = await db.rpc("pxs_dashboard", { p_user_id: user.id });
      if (error) return json({ error: "Could not load rewards dashboard" }, 500, origin);
      const { data: demoRewards, error: demoError } = await db.rpc("pxs_demo_get_summary", { p_user_id: user.id });
      if (demoError) return json({ error: "Could not load Community Points" }, 500, origin);
      data.demo_rewards = demoRewards || {};
      const { data: activeSession, error: sessionError } = await db
        .from("participation_sessions")
        .select("id,started_at,pow_required,pow_challenge,pow_difficulty_bits")
        .eq("user_id", user.id).eq("status", "active").maybeSingle();
      if (sessionError) return json({ error: "Could not load active mining session" }, 500, origin);
      data.active_session = activeSession || null;
      return json({ data }, 200, origin);
    }
    if (action === "start") {
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      const challenge = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
      const difficultyBits = 16;
      const { data, error } = await db.rpc("pxs_start_pow_participation", {
        p_user_id: user.id, p_challenge: challenge, p_difficulty_bits: difficultyBits
      });
      if (error) return json({ error: "Could not start proof-of-work session" }, 400, origin);
      const { data: session, error: sessionError } = await db
        .from("participation_sessions")
        .select("id,started_at,pow_challenge,pow_difficulty_bits,pow_required")
        .eq("id", data).eq("user_id", user.id).single();
      if (sessionError || !session?.pow_required || !session.pow_challenge) {
        return json({ error: "Could not load the active proof-of-work challenge. Cancel the session and retry." }, 500, origin);
      }
      return json({
        session_id: session.id, started_at: session.started_at,
        challenge: session.pow_challenge,
        difficulty_bits: session.pow_difficulty_bits || difficultyBits,
        min_session_seconds: 300, resumed: session.pow_challenge !== challenge,
        status: "active", source: "server_timestamp",
        proof_of_work: true, asset_type: "PXS_CREDIT", token_issued: false
      }, 200, origin);
    }
    if (action === "complete") {
      if (typeof body.nonce !== "string" || !/^\d{1,16}$/.test(body.nonce)) {
        return json({ error: "A valid proof-of-work nonce is required." }, 400, origin);
      }
      const { data, error } = await db.rpc("pxs_complete_pow_participation", {
        p_user_id: user.id, p_session_id: body.session_id, p_nonce: body.nonce
      });
      if (error) {
        const message = String(error.message || "");
        if (message.includes("Minimum session duration")) return json({ error: "Keep the mining session active until the five-minute minimum is reached." }, 409, origin);
        if (message.includes("Invalid proof-of-work nonce")) return json({ error: "The proof was not valid. Start a new session and try again." }, 400, origin);
        return json({ error: "Could not verify and complete the mining session" }, 400, origin);
      }
      const proofResult = data?.[0] ?? null;
      const { data: demoRows, error: demoError } = await db.rpc("pxs_demo_award_event", {
        p_user_id: user.id, p_event_type: "participation", p_reference_id: body.session_id
      });
      if (demoError) return json({ error: "Proof verified, but points could not be recorded. Contact support with this session ID." }, 503, origin);
      return json({
        result: proofResult, demo_reward: Array.isArray(demoRows) ? demoRows[0] : null,
        proof_verified: true, asset_type: "PXS_CREDIT", token_issued: false, mining: true
      }, 200, origin);
    }
    if (action === "cancel") {
      const { data, error } = await db.rpc("pxs_cancel_participation", {
        p_user_id: user.id, p_session_id: body.session_id
      });
      if (error) return json({ error: "Could not cancel participation" }, 400, origin);
      return json({ cancelled: Boolean(data), token_issued: false }, 200, origin);
    }
    const { data, error } = await db.rpc("pxs_claim_daily", { p_user_id: user.id });
    if (error) return json({ error: "Daily claim failed" }, 400, origin);
    return json({ result: data?.[0] ?? null, asset_type: "PXS_CREDIT", token_issued: false }, 200, origin);
  } catch {
    return json({ error: "Rewards service temporarily unavailable" }, 503, origin);
  }
});

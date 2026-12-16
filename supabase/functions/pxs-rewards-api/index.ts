import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
  const allowedActions = new Set(["dashboard", "start", "complete", "cancel", "claim_daily", "admin_overview", "admin_list_referrals", "admin_qualify_referral", "admin_reject_referral"]);
  if (!allowedActions.has(action)) return json({ error: "Unknown action" }, 400, origin);
  if ((action === "admin_qualify_referral" || action === "admin_reject_referral") &&\n      (typeof body.referral_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.referral_id))) {\n    return json({ error: "Valid referral_id is required" }, 400, origin);\n  }\n  if (action === "admin_reject_referral" && (typeof body.reason !== "string" || body.reason.trim().length < 5 || body.reason.trim().length > 500)) {\n    return json({ error: "A rejection reason of 5 to 500 characters is required" }, 400, origin);\n  }\n  if ((action === "complete" || action === "cancel") &&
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
    start: 5,
    complete: 5,
    cancel: 5,
    claim_daily: 3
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

      if (action === "admin_qualify_referral") {
        if (referral.status === "rejected") return json({ error: "Rejected referrals cannot be qualified" }, 409, origin);
        if (referral.status === "qualified") return json({ referral, unchanged: true, credits_issued: 0 }, 200, origin);
        const { data: updated, error: updateError } = await db.from("referrals")
          .update({ status: "qualified", qualified_at: new Date().toISOString() })
          .eq("id", referralId).eq("status", "registered")
          .select("id,inviter_id,invitee_id,status,qualified_at,created_at").maybeSingle();
        if (updateError) return json({ error: "Could not qualify referral" }, 500, origin);
        if (!updated) return json({ error: "Referral status changed; reload and retry" }, 409, origin);
        const { error: auditError } = await db.from("admin_audit_log").insert({
          actor_id: user.id, action: "referral_qualified", target_type: "referral",
          target_id: referralId, reason: "Manually qualified by authorized administrator",
          old_values: { status: referral.status }, new_values: { status: "qualified", credits_issued: 0 }
        });
        if (auditError) return json({ error: "Referral updated but audit logging failed; contact an owner" }, 500, origin);
        return json({ referral: updated, credits_issued: 0, token_issued: false }, 200, origin);
      }

      if (referral.status === "rejected") return json({ referral, unchanged: true, credits_issued: 0 }, 200, origin);
      const reason = String(body.reason).trim();
      const { data: updated, error: updateError } = await db.from("referrals")
        .update({ status: "rejected", qualified_at: null })
        .eq("id", referralId).eq("status", "registered")
        .select("id,inviter_id,invitee_id,status,qualified_at,created_at").maybeSingle();
      if (updateError) return json({ error: "Could not reject referral" }, 500, origin);
      if (!updated) return json({ error: "Only registered referrals can be rejected" }, 409, origin);
      const { error: auditError } = await db.from("admin_audit_log").insert({
        actor_id: user.id, action: "referral_rejected", target_type: "referral",
        target_id: referralId, reason,
        old_values: { status: referral.status }, new_values: { status: "rejected", credits_issued: 0 }
      });
      if (auditError) return json({ error: "Referral updated but audit logging failed; contact an owner" }, 500, origin);
      return json({ referral: updated, credits_issued: 0, token_issued: false }, 200, origin);
    } catch {
      return json({ error: "Administration service temporarily unavailable" }, 503, origin);
    }
  }

  // A is canonical for profile identity and referral attribution. Read the caller's
  // own row through A's RLS-protected REST endpoint; never trust editable metadata
  // for inviter attribution.
  let authProfile: { referral_code?: string; referred_by?: string | null } | undefined;
  try {
    const profileResponse = await fetch(
      `${AUTH_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=referral_code,referred_by`,
      {
        headers: {
          apikey: AUTH_PUBLIC_KEY,
          Authorization: authHeader,
          Accept: "application/json"
        }
      }
    );
    if (!profileResponse.ok) return json({ error: "Could not synchronize account profile" }, 503, origin);
    const rows = await profileResponse.json();
    authProfile = Array.isArray(rows) ? rows[0] : undefined;
    if (!authProfile?.referral_code) return json({ error: "Account profile is not ready" }, 409, origin);
  } catch {
    return json({ error: "Account profile service unavailable" }, 503, origin);
  }

  const displayName = String(
    user.user_metadata?.display_name || user.user_metadata?.full_name ||
    user.email?.split("@")[0] || "PXS Member"
  ).slice(0, 80);
  const referredBy = authProfile.referred_by && authProfile.referred_by !== user.id
    ? authProfile.referred_by : null;

  // Mirror A's stable referral code and resolved inviter into B. This makes the
  // referral URL shown by B match the code that A validates at signup.
  const { error: profileError } = await db.from("profiles").upsert(
    {
      id: user.id,
      display_name: displayName,
      referral_code: authProfile.referral_code,
      referred_by: referredBy
    },
    { onConflict: "id" }
  );
  if (profileError) return json({ error: "Could not initialize rewards profile" }, 500, origin);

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
    if (action === "dashboard") {
      const { data, error } = await db.rpc("pxs_dashboard", { p_user_id: user.id });
      if (error) return json({ error: "Could not load rewards dashboard" }, 500, origin);
      return json({ data }, 200, origin);
    }
    if (action === "start") {
      const { data, error } = await db.rpc("pxs_start_participation", { p_user_id: user.id });
      if (error) return json({ error: "Could not start participation" }, 400, origin);
      return json({ session_id: data, status: "active", source: "server_timestamp", mining: false, token_issued: false }, 200, origin);
    }
    if (action === "complete") {
      const { data, error } = await db.rpc("pxs_complete_participation", {
        p_user_id: user.id, p_session_id: body.session_id
      });
      if (error) return json({ error: "Could not complete participation" }, 400, origin);
      return json({ result: data?.[0] ?? null, asset_type: "PXS_CREDIT", token_issued: false, mining: false }, 200, origin);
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

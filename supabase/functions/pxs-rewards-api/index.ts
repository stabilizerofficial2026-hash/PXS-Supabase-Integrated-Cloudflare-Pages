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
       /^[a-z0-9-]+\\.pxs-innovation-frontend-git\\.pages\\.dev$/.test(parsed.hostname));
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
  const allowedActions = new Set(["dashboard", "start", "complete", "cancel", "claim_daily"]);
  if (!allowedActions.has(action)) return json({ error: "Unknown action" }, 400, origin);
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

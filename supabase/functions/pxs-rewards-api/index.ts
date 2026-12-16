import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const AUTH_URL = "https://erwampzcvcsmftfqjwyi.supabase.co";
const AUTH_PUBLIC_KEY = "sb_publishable_XWUgkual5jHLJGZ9XJQEDA_TJSAbxjs";
const REWARDS_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(REWARDS_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);

  // Verify the user's access token against the ORIGINAL PXS Auth project.
  const authResponse = await fetch(`${AUTH_URL}/auth/v1/user`, {
    headers: { apikey: AUTH_PUBLIC_KEY, Authorization: authHeader }
  });
  if (!authResponse.ok) return json({ error: "Invalid or expired PXS session" }, 401);
  const user = await authResponse.json();
  if (!user?.id) return json({ error: "Authenticated user identity missing" }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  const action = String(body.action || "");

  // Create the rewards-side profile on first authenticated request; identity stays owned by the Auth project.
  const displayName = String(user.user_metadata?.display_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "PXS Member").slice(0, 80);
  const { error: profileError } = await db.from("profiles").upsert(
    { id: user.id, display_name: displayName, updated_at: new Date().toISOString() },
    { onConflict: "id", ignoreDuplicates: false }
  );
  if (profileError) return json({ error: "Could not initialize rewards profile", detail: profileError.message }, 500);

  if (action === "dashboard") {
    const { data, error } = await db.rpc("pxs_dashboard", { p_user_id: user.id });
    if (error) return json({ error: error.message }, 500);
    return json({ data });
  }
  if (action === "start") {
    const { data, error } = await db.rpc("pxs_start_participation", { p_user_id: user.id });
    if (error) return json({ error: error.message }, 400);
    return json({ session_id: data, status: "active", source: "server_timestamp", mining: false, token_issued: false });
  }
  if (action === "complete") {
    const sessionId = String(body.session_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return json({ error: "Valid session_id is required" }, 400);
    const { data, error } = await db.rpc("pxs_complete_participation", { p_user_id: user.id, p_session_id: sessionId });
    if (error) return json({ error: error.message }, 400);
    return json({ result: data?.[0] ?? null, asset_type: "PXS_CREDIT", token_issued: false, mining: false });
  }
  if (action === "cancel") {
    const sessionId = String(body.session_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return json({ error: "Valid session_id is required" }, 400);
    const { data, error } = await db.rpc("pxs_cancel_participation", { p_user_id: user.id, p_session_id: sessionId });
    if (error) return json({ error: error.message }, 400);
    return json({ cancelled: Boolean(data), token_issued: false });
  }
  if (action === "claim_daily") {
    const { data, error } = await db.rpc("pxs_claim_daily", { p_user_id: user.id });
    if (error) return json({ error: error.message }, 400);
    return json({ result: data?.[0] ?? null, asset_type: "PXS_CREDIT", token_issued: false });
  }
  return json({ error: "Unknown action" }, 400);
});

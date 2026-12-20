import { createClient } from "npm:@supabase/supabase-js@2.120.1";
function corsHeaders(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  const configured = (Deno.env.get("PXS_ALLOWED_ORIGINS") ?? "").split(",").map(v => v.trim()).filter(Boolean);
  const allowed = configured.includes(origin) || /^https:\/\/(?:[a-z0-9-]+\.)?pxs-innovation-frontend-git\.pages\.dev$/i.test(origin) || ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:8788", "http://127.0.0.1:8788"].includes(origin);
  return { "Access-Control-Allow-Origin": allowed ? origin : "null", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
}
Deno.serve(async (req: Request) => {
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });
  const authorization = req.headers.get("Authorization");
  if (!authorization) return Response.json({ error: "Authentication required" }, { status: 401, headers: cors });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authorization } } });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Invalid session" }, { status: 401, headers: cors });
  let body: { session_id?: string };
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400, headers: cors }); }
  if (!body.session_id || !/^[0-9a-f-]{36}$/i.test(body.session_id)) return Response.json({ error: "A valid session_id is required" }, { status: 400, headers: cors });
  const { data, error } = await supabase.rpc("complete_px_participation", { p_session_id: body.session_id });
  if (error) return Response.json({ error: error.message }, { status: 400, headers: cors });
  return Response.json({ result: data?.[0] ?? null, asset_type: "PXS_CREDIT", token_issued: false, mining: false }, { headers: cors });
});

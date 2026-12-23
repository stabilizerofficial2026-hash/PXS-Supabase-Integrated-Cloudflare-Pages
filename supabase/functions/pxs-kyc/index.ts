import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const AUTH_URL = "https://erwampzcvcsmftfqjwyi.supabase.co";
const AUTH_KEY = "sb_publishable_XWUgkual5jHLJGZ9XJQEDA_TJSAbxjs";
const DB_URL = Deno.env.get("SUPABASE_URL");
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!DB_URL || !KEY) throw new Error("KYC environment is incomplete.");
const db = createClient(DB_URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const BUCKET = "kyc-documents";
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const ID_TYPES = ["passport", "national_id", "driver_license", "other"];
const origins = ["https://pxs-innovation-frontend-git.pages.dev"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function allowed(o: string | null) {
  if (!o) return true;
  if (origins.includes(o)) return true;
  return /^https:\/\/([a-z0-9-]+\.)?pxs-innovation-frontend-git\.pages\.dev$/.test(o);
}
function cors(o: string | null): HeadersInit {
  const h: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (o && allowed(o)) h["Access-Control-Allow-Origin"] = o;
  return h;
}
function out(v: unknown, s = 200, o: string | null = null) {
  return new Response(JSON.stringify(v), { status: s, headers: { ...cors(o), "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function str(v: unknown, max: number) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function isAdult(dob: string) {
  const d = new Date(dob + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.getTime() > Date.now()) return false;
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const beforeBirthday = now.getUTCMonth() < d.getUTCMonth() || (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 18 && age <= 120;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (origin && !allowed(origin)) return out({ error: "Origin not allowed" }, 403, origin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return out({ error: "Method not allowed" }, 405, origin);

  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return out({ error: "Sign in to continue." }, 401, origin);

  let user: any;
  try {
    const r = await fetch(AUTH_URL + "/auth/v1/user", { headers: { apikey: AUTH_KEY, Authorization: auth } });
    if (!r.ok) return out({ error: "Your session is invalid or expired. Sign in again." }, 401, origin);
    user = await r.json();
  } catch {
    return out({ error: "Authentication service unavailable." }, 503, origin);
  }
  if (!user?.id) return out({ error: "Your session is invalid or expired. Sign in again." }, 401, origin);

  let b: any;
  try {
    const raw = await req.text();
    if (raw.length > 20_000) return out({ error: "Request too large" }, 413, origin);
    b = JSON.parse(raw);
    if (!b || typeof b !== "object" || Array.isArray(b)) throw new Error("bad body");
  } catch {
    return out({ error: "Invalid JSON body" }, 400, origin);
  }

  const isAdmin = async () => {
    const { data, error } = await db.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    return !!data && ["owner", "admin"].includes(data.role);
  };
  const ownPathOk = (path: string) => path.startsWith(user.id + "/") && /^[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/i.test(path.slice(user.id.length + 1));

  try {
    const action = String(b.action || "");

    if (action === "status") {
      const { data, error } = await db.from("kyc_submissions")
        .select("status,created_at,reject_reason").eq("user_id", user.id)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return out({ submission: data || null }, 200, origin);
    }

    if (action === "prepare_upload") {
      const ext = TYPES[String(b.mime || "")];
      if (!ext) return out({ error: "Upload a JPG, PNG, WebP or PDF file." }, 422, origin);
      const size = Number(b.size);
      if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) return out({ error: "Documents must be 5 MB or smaller." }, 413, origin);
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error || !data?.token) throw error || new Error("no token");
      return out({ path, token: data.token }, 200, origin);
    }

    if (action === "submit") {
      const fullName = str(b.full_legal_name, 120);
      const dob = str(b.date_of_birth, 10);
      const nationality = str(b.nationality, 80);
      const country = str(b.country, 80);
      const address = str(b.address, 300);
      const idType = str(b.id_type, 30);
      const idPath = b.id_path ? String(b.id_path) : null;
      if (b.consent !== true) return out({ error: "Please confirm the privacy notice to continue." }, 422, origin);
      if (fullName.length < 2) return out({ error: "Enter your full legal name." }, 422, origin);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || !isAdult(dob)) return out({ error: "You must be 18 or older, and the date of birth must be valid." }, 422, origin);
      if (nationality.length < 2 || country.length < 2) return out({ error: "Enter your nationality and country." }, 422, origin);
      if (address.length < 5) return out({ error: "Enter your address." }, 422, origin);
      if (!ID_TYPES.includes(idType)) return out({ error: "Choose a valid ID type." }, 422, origin);
      if (idPath) {
        if (!ownPathOk(idPath)) return out({ error: "The ID upload was not recognised. Try again." }, 422, origin);
        const name = idPath.slice(user.id.length + 1);
        const { data: found, error: listError } = await db.storage.from(BUCKET).list(user.id, { search: name, limit: 1 });
        if (listError) throw listError;
        if (!found || !found.length) return out({ error: "The ID upload did not finish. Try again." }, 422, origin);
      }
      const { data: open, error: openError } = await db.from("kyc_submissions")
        .select("id,status").eq("user_id", user.id).in("status", ["pending", "approved"]).limit(1).maybeSingle();
      if (openError) throw openError;
      if (open) {
        return out({ error: open.status === "approved" ? "Your identity is already verified." : "Your submission is already waiting for review." }, 409, origin);
      }
      const { data: row, error } = await db.from("kyc_submissions").insert({
        user_id: user.id, status: "pending", full_legal_name: fullName, date_of_birth: dob,
        nationality, country, address, id_type: idType, id_path: idPath,
      }).select("id,status,created_at").single();
      if (error) {
        if (error.code === "23505") return out({ error: "Your submission is already waiting for review." }, 409, origin);
        throw error;
      }
      return out({ submission: { status: row.status, created_at: row.created_at } }, 201, origin);
    }

    if (action === "admin_list") {
      if (!(await isAdmin())) return out({ error: "Owner or administrator access is required." }, 403, origin);
      const { data, error } = await db.from("kyc_submissions")
        .select("id,user_id,status,full_legal_name,date_of_birth,nationality,country,address,id_type,id_path,created_at")
        .eq("status", "pending").order("created_at", { ascending: true }).limit(100);
      if (error) throw error;
      const items = [];
      for (const row of data || []) {
        let id_url: string | null = null;
        if (row.id_path) {
          const { data: signed } = await db.storage.from(BUCKET).createSignedUrl(row.id_path, 300);
          id_url = signed?.signedUrl || null;
        }
        items.push({ ...row, id_url });
      }
      return out({ items }, 200, origin);
    }

    if (action === "admin_decide") {
      if (!(await isAdmin())) return out({ error: "Owner or administrator access is required." }, 403, origin);
      if (!UUID_RE.test(String(b.submission_id || ""))) return out({ error: "Invalid submission." }, 400, origin);
      const decision = String(b.decision || "");
      if (decision !== "approved" && decision !== "rejected") return out({ error: "Choose approve or reject." }, 422, origin);
      const reason = decision === "rejected" ? str(b.reason, 300) : null;
      if (decision === "rejected" && reason.length < 3) return out({ error: "Give a short reason for rejecting." }, 422, origin);
      const { data: updated, error } = await db.from("kyc_submissions")
        .update({ status: decision, reviewed_by: user.id, reviewed_at: new Date().toISOString(), reject_reason: reason })
        .eq("id", String(b.submission_id)).eq("status", "pending").select("id,user_id").maybeSingle();
      if (error) throw error;
      if (!updated) return out({ error: "This submission is no longer pending." }, 404, origin);
      const { error: auditError } = await db.from("admin_audit_log").insert({
        actor_id: user.id, action: "kyc_" + decision, target_type: "kyc_submission", target_id: updated.id, reason,
      });
      if (auditError) throw auditError;
      return out({ submission_id: updated.id, status: decision }, 200, origin);
    }

    return out({ error: "Unknown KYC action" }, 400, origin);
  } catch (e) {
    console.error("kyc failed", (e as any)?.message || e);
    return out({ error: "Identity verification service error." }, 500, origin);
  }
});

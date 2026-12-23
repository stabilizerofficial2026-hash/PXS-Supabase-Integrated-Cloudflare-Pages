import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const AUTH_URL = "https://erwampzcvcsmftfqjwyi.supabase.co";
const AUTH_KEY = "sb_publishable_XWUgkual5jHLJGZ9XJQEDA_TJSAbxjs";
const DB_URL = Deno.env.get("SUPABASE_URL");
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!DB_URL || !KEY) throw new Error("Community media environment is incomplete.");
const db = createClient(DB_URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const BUCKET = "community-media";
const TYPES: Record<string, { ext: string; kind: string; max: number }> = {
  "image/jpeg": { ext: "jpg", kind: "image", max: 2 * 1024 * 1024 },
  "image/png": { ext: "png", kind: "image", max: 2 * 1024 * 1024 },
  "image/webp": { ext: "webp", kind: "image", max: 2 * 1024 * 1024 },
  "video/mp4": { ext: "mp4", kind: "video", max: 50 * 1024 * 1024 },
  "video/webm": { ext: "webm", kind: "video", max: 50 * 1024 * 1024 },
};
const origins = ["https://pxs-innovation-frontend-git.pages.dev"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LINK_RE = /(?:https?:\/\/|www\.|\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b)/i;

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
function publicUrl(path: string) {
  return `${DB_URL}/storage/v1/object/public/${BUCKET}/${path}`;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (origin && !allowed(origin)) return out({ error: "Origin not allowed" }, 403, origin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return out({ error: "Method not allowed" }, 405, origin);

  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return out({ error: "Sign in to use the Community Hub." }, 401, origin);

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
    if (raw.length > 100_000) return out({ error: "Request too large" }, 413, origin);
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

  try {
    const action = String(b.action || "");

    if (action === "meta") {
      const ids = Array.isArray(b.post_ids) ? b.post_ids.map(String).filter(id => UUID_RE.test(id)).slice(0, 100) : [];
      if (!ids.length) return out({ items: [] }, 200, origin);
      const { data, error } = await db.from("community_posts")
        .select("id,image_path,image_caption,is_pinned,media_type").in("id", ids).eq("status", "published");
      if (error) throw error;
      const items = (data || []).map((p: any) => ({
        id: p.id,
        media_type: p.media_type || (p.image_path ? "image" : null),
        media_url: p.image_path ? publicUrl(p.image_path) : null,
        image_caption: p.image_caption || null,
        is_pinned: !!p.is_pinned,
      }));
      return out({ items }, 200, origin);
    }

    if (action === "prepare_upload") {
      if (!(await isAdmin())) return out({ error: "Owner or administrator access is required." }, 403, origin);
      const type = TYPES[String(b.mime || "")];
      if (!type) return out({ error: "Upload a JPG, PNG, WebP, MP4 or WebM file." }, 422, origin);
      const size = Number(b.size);
      if (!Number.isFinite(size) || size <= 0 || size > type.max) {
        return out({ error: type.kind === "video" ? "Videos must be 50 MB or smaller." : "Images must be 2 MB or smaller." }, 413, origin);
      }
      const path = `${user.id}/${crypto.randomUUID()}.${type.ext}`;
      const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error || !data?.token) throw error || new Error("no token");
      return out({ path, token: data.token, media_type: type.kind }, 200, origin);
    }

    if (action === "finalize_post") {
      if (!(await isAdmin())) return out({ error: "Owner or administrator access is required." }, 403, origin);
      const body = String(b.body || "").trim();
      if (!body || body.length > 2000) return out({ error: "Post text must be 1 to 2,000 characters." }, 422, origin);
      const caption = b.caption ? String(b.caption).trim().slice(0, 280) : null;
      if (LINK_RE.test(body) || (caption && LINK_RE.test(caption))) {
        return out({ error: "Links and external addresses are disabled in posts." }, 422, origin);
      }
      const path = String(b.path || "");
      const m = path.match(/^([0-9a-f-]{36})\/([0-9a-f-]{36})\.(jpg|png|webp|mp4|webm)$/i);
      if (!m || m[1] !== user.id) return out({ error: "Upload not recognised. Try again." }, 422, origin);
      const ext = m[3].toLowerCase();
      const mediaType = ext === "mp4" || ext === "webm" ? "video" : "image";
      const { data: exists, error: listError } = await db.storage.from(BUCKET).list(user.id, { search: m[2] + "." + ext, limit: 1 });
      if (listError) throw listError;
      if (!exists || !exists.length) return out({ error: "The upload did not finish. Try again." }, 422, origin);
      const { data: post, error } = await db.from("community_posts")
        .insert({ user_id: user.id, body, image_path: path, image_caption: caption, media_type: mediaType })
        .select("id").single();
      if (error) {
        await db.storage.from(BUCKET).remove([path]);
        throw error;
      }
      return out({ post_id: post.id, media_type: mediaType }, 201, origin);
    }

    if (action === "set_pin") {
      if (!(await isAdmin())) return out({ error: "Owner or administrator access is required." }, 403, origin);
      if (!UUID_RE.test(String(b.post_id || ""))) return out({ error: "Invalid post." }, 400, origin);
      const pinned = b.pinned === true;
      const { data, error } = await db.from("community_posts")
        .update({ is_pinned: pinned }).eq("id", String(b.post_id)).eq("status", "published")
        .select("id").maybeSingle();
      if (error) throw error;
      if (!data) return out({ error: "This post is unavailable." }, 404, origin);
      return out({ post_id: data.id, pinned }, 200, origin);
    }

    return out({ error: "Unknown media action" }, 400, origin);
  } catch (e) {
    console.error("community media failed", (e as any)?.message || e);
    return out({ error: "Community media service error." }, 500, origin);
  }
});

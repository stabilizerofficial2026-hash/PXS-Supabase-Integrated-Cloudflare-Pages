// Admin image and video posts, captions and pins. Decorates feed cards after they render.
(() => {
  const feed = document.getElementById("communityFeed");
  const form = document.getElementById("communityPostForm");
  const composer = document.getElementById("communityComposerWrap");
  const statusEl = document.getElementById("communityStatus");
  const refresh = document.getElementById("communityRefresh");
  if (!feed || !form || !composer) return;
  const config = window.PXS_SUPABASE_CONFIG || {};
  const imageInput = document.getElementById("cmImage");
  const captionInput = document.getElementById("cmCaption");
  const BUCKET = "community-media";
  const LIMITS = { image: 2 * 1024 * 1024, video: 50 * 1024 * 1024 };
  const say = text => { if (statusEl) statusEl.textContent = text; };
  const canPost = () => !composer.hidden;

  async function token() {
    const { data } = await window.PXSAuth.client.auth.getSession();
    const value = data?.session?.access_token;
    if (!value) throw new Error("Sign in to continue.");
    return value;
  }
  async function call(body) {
    const response = await fetch(config.rewardsUrl + "/functions/v1/pxs-community-media", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + await token() },
      body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Community media request failed.");
    return result;
  }

  // Admins publish through three steps: request an upload link, send the file straight to storage, then save the post.
  form.addEventListener("submit", async event => {
    const file = imageInput?.files?.[0];
    if (!canPost() || !file) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const button = form.querySelector("button[type=submit]");
    const body = form.elements.body.value.trim();
    if (!body) return;
    const kind = file.type.startsWith("video/") ? "video" : "image";
    if (file.size > LIMITS[kind]) { say(kind === "video" ? "Videos must be 50 MB or smaller." : "Images must be 2 MB or smaller."); return; }
    button.disabled = true;
    button.textContent = "Publishing…";
    try {
      say(kind === "video" ? "Uploading video…" : "Uploading image…");
      const prepared = await call({ action: "prepare_upload", mime: file.type, size: file.size });
      const uploadUrl = config.rewardsUrl + "/storage/v1/object/upload/sign/" + BUCKET + "/" + prepared.path + "?token=" + encodeURIComponent(prepared.token);
      const upload = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": file.type, "x-upsert": "false" }, body: file });
      if (!upload.ok) throw new Error("The file could not be uploaded. Try again.");
      await call({ action: "finalize_post", path: prepared.path, body, caption: captionInput?.value.trim() || null });
      form.elements.body.value = "";
      imageInput.value = "";
      captionInput.value = "";
      say("Your post has been published.");
      refresh?.click();
    } catch (error) {
      say(error.message || "Could not publish the post.");
    } finally {
      button.disabled = false;
      button.textContent = "Publish post";
    }
  }, true);

  document.addEventListener("click", async event => {
    const pin = event.target.closest("[data-cm-pin]");
    if (!pin) return;
    event.preventDefault();
    pin.disabled = true;
    try {
      await call({ action: "set_pin", post_id: pin.dataset.cmPin, pinned: pin.dataset.pinned === "true" });
      refresh?.click();
    } catch (error) {
      say(error.message || "Could not update the pin.");
      pin.disabled = false;
    }
  });

  // Feed rendering asks for media details before drawing cards, so images never appear and disappear after render.
  window.PXSMediaMeta = async ids => {
    const map = new Map();
    if (!ids.length) return map;
    const data = await call({ action: "meta", post_ids: ids });
    (data.items || []).forEach(item => map.set(String(item.id), item));
    return map;
  };
})();

// Admin image posts, captions and pins. Decorates feed cards after they render.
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
  const MAX_BYTES = 2 * 1024 * 1024;
  const say = text => { if (statusEl) statusEl.textContent = text; };
  const canPost = () => !composer.hidden;

  async function call(body) {
    const { data } = await window.PXSAuth.client.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) throw new Error("Sign in to continue.");
    const response = await fetch(config.rewardsUrl + "/functions/v1/pxs-community-media", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Community media request failed.");
    return result;
  }
  const readBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.readAsDataURL(file);
  });

  // With an image attached, admins publish through the media function. Otherwise the existing text flow runs.
  form.addEventListener("submit", async event => {
    const file = imageInput?.files?.[0];
    if (!canPost() || !file) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const button = form.querySelector("button[type=submit]");
    const body = form.elements.body.value.trim();
    if (!body) return;
    if (file.size > MAX_BYTES) { say("Images must be 2 MB or smaller."); return; }
    button.disabled = true;
    button.textContent = "Publishing…";
    try {
      await call({ action: "upload_post", body, caption: captionInput?.value.trim() || null, mime: file.type, image_base64: await readBase64(file) });
      form.elements.body.value = "";
      imageInput.value = "";
      captionInput.value = "";
      say("Your post with image has been published.");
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

  function reorder() {
    const cards = [...feed.querySelectorAll(".hub-post[data-post-id]")];
    const sorted = [...cards].sort((a, b) => (b.dataset.pinned === "1") - (a.dataset.pinned === "1"));
    if (sorted.every((card, index) => card === cards[index])) return;
    sorted.forEach(card => feed.appendChild(card));
  }

  async function decorate() {
    const cards = [...feed.querySelectorAll(".hub-post[data-post-id]:not([data-cm-done])")];
    if (!cards.length) { reorder(); return; }
    cards.forEach(card => { card.dataset.cmDone = "1"; });
    let items;
    try {
      const data = await call({ action: "meta", post_ids: cards.map(card => card.dataset.postId) });
      items = data.items || [];
    } catch {
      cards.forEach(card => { delete card.dataset.cmDone; });
      return;
    }
    const byId = new Map(items.map(item => [item.id, item]));
    cards.forEach(card => {
      const info = byId.get(card.dataset.postId) || {};
      if (info.image_url) {
        const figure = document.createElement("figure");
        figure.className = "cm-media";
        const img = document.createElement("img");
        img.src = info.image_url;
        img.alt = info.image_caption || "Community image";
        img.loading = "lazy";
        figure.append(img);
        if (info.image_caption) {
          const caption = document.createElement("figcaption");
          caption.textContent = info.image_caption;
          figure.append(caption);
        }
        card.querySelector(".hub-post-body")?.after(figure);
      }
      card.dataset.pinned = info.is_pinned ? "1" : "0";
      if (info.is_pinned) {
        const pill = document.createElement("span");
        pill.className = "cm-pill";
        pill.textContent = "Pinned";
        card.prepend(pill);
      }
      const row = card.querySelector(".hub-like-row");
      if (canPost() && row && !row.querySelector("[data-cm-pin]")) {
        const pinButton = document.createElement("button");
        pinButton.type = "button";
        pinButton.className = "cm-pin";
        pinButton.dataset.cmPin = card.dataset.postId;
        pinButton.dataset.pinned = info.is_pinned ? "false" : "true";
        pinButton.textContent = info.is_pinned ? "Unpin" : "Pin";
        row.prepend(pinButton);
      }
    });
    reorder();
  }

  new MutationObserver(() => { decorate(); }).observe(feed, { childList: true });
})();

(() => {
  "use strict";
  const root = document.getElementById("communityHub");
  if (!root) return;
  const config = window.PXS_SUPABASE_CONFIG || {};
  const auth = window.PXSAuth;
  const $ = (selector, parent = root) => parent.querySelector(selector);
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
  let session = null;
  let busy = false;
  let pendingReload = false;
  let refreshTimer = null;
  let identityGeneration = 0;
  let activeUserId = null;
  let previousPostIds = null;

  function status(message, kind = "info") {
    const node = $("#communityStatus");
    if (node) { node.textContent = message; node.dataset.kind = kind; }
  }
  async function api(action, values = {}) {
    const activeSession = session;
    if (!activeSession?.access_token) throw new Error("Sign in to use the Community Hub.");
    const response = await fetch(config.rewardsUrl + "/functions/v1/pxs-community-api", {
      method:"POST",
      headers:{
        "Content-Type":"application/json",
        "apikey":config.rewardsKey,
        "Authorization":"Bearer " + activeSession.access_token
      },
      body:JSON.stringify({action,...values})
    });
    let data = {};
    try { data = await response.json(); } catch (_) {}
    if (!response.ok) throw new Error(data.error || "Community request failed.");
    return data;
  }
  function time(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleString([], {dateStyle:"medium",timeStyle:"short"});
  }
  let postingAllowed = false;
  function mediaHtml(post) {
    if (!post.media_url) return "";
    const caption = post.image_caption ? "<figcaption>" + esc(post.image_caption) + "</figcaption>" : "";
    const media = post.media_type === "video"
      ? '<video src="' + esc(post.media_url) + '" controls playsinline preload="metadata"></video>'
      : '<img src="' + esc(post.media_url) + '" alt="' + esc(post.image_caption || "Community image") + '" loading="lazy">';
    return '<figure class="cm-media">' + media + caption + "</figure>";
  }
  // Update the feed in place: unchanged posts keep their DOM (and any reply text being typed),
  // changed posts are swapped individually, and only moved nodes are reinserted.
  function hashText(text) {
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
    return String(h >>> 0);
  }
  // One comment row, used by both the feed render and optimistic inserts after a reply.
  function commentHtml(comment, canModerate) {
    const name = comment.member_name || "PXS Member";
    const initial = name.trim().charAt(0).toUpperCase() || "P";
    const avatar = comment.member_avatar ? '<img src="' + esc(comment.member_avatar) + '" alt="">' : esc(initial);
    const mine = Boolean(session && comment.user_id === session.user.id);
    const actions = comment.pending ? "" : `<div class="hub-comment-actions"><button type="button" class="hub-comment-like ${comment.liked_by_me ? "is-liked" : ""}" data-like-comment="${esc(comment.id)}" aria-pressed="${comment.liked_by_me ? "true" : "false"}">${comment.liked_by_me ? "♥" : "♡"} <span>${Number(comment.like_count || 0)}</span></button><button class="hub-report" type="button" data-report-type="comment" data-report-id="${esc(comment.id)}">Report</button>${mine ? '<button class="hub-edit" type="button" data-edit-comment="' + esc(comment.id) + '">Edit</button>' : ""}${mine ? '<button class="hub-delete" type="button" data-delete-comment="' + esc(comment.id) + '">Delete</button>' : ""}${canModerate ? '<button class="hub-delete" type="button" data-mod-inline data-target-type="comment" data-target-id="' + esc(comment.id) + '">Remove</button>' : ""}</div>`;
    return `<div class="hub-comment" data-comment-id="${esc(comment.id)}"${comment.pending ? ' data-pending="1"' : ""}><div class="hub-comment-top"><div class="hub-avatar hub-avatar-sm">${avatar}</div><div class="hub-comment-meta"><div class="hub-comment-name"><b>${esc(name)}</b><span class="hub-member-badge">${esc(comment.member_badge || "Copper")}</span></div><time>${esc(time(comment.created_at))}</time>${comment.edited_at ? '<span class="hub-edited">Edited</span>' : ""}</div></div><p>${esc(comment.body)}</p>${actions}</div>`;
  }
  function patchFeed(feed, html, posts) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const incoming = [...template.content.children];
    [...feed.children].forEach(el => { if (!el.dataset.postId) el.remove(); });
    const existing = new Map([...feed.children].filter(el => el.dataset.postId).map(el => [el.dataset.postId, el]));
    const ordered = incoming.map((node, index) => {
      const id = node.dataset.postId;
      const old = existing.get(id);
      if (old && (old.dataset.sig === node.dataset.sig || old.querySelector(".hub-edit-form"))) return old;
      if (old) {
        const draft = old.querySelector(".hub-reply-form input");
        const draftValue = draft ? draft.value : "";
        const focused = draft && document.activeElement === draft;
        feed.replaceChild(node, old);
        existing.delete(id);
        const newInput = node.querySelector(".hub-reply-form input");
        if (newInput && draftValue) newInput.value = draftValue;
        if (newInput && focused) newInput.focus();
        return node;
      }
      node.classList.add("hub-post-enter");
      return node;
    });
    existing.forEach(old => old.remove());
    ordered.forEach((node, index) => {
      const current = feed.children[index];
      if (current !== node) feed.insertBefore(node, current || null);
    });
  }
  function renderFeed(posts) {
    const feed = $("#communityFeed");
    if (!feed) return;
    if (!posts.length) {
      feed.innerHTML = '<div class="hub-empty"><b>No posts yet</b><span>Start the conversation with a useful update, question or idea.</span></div>';
      return;
    }
    const rendered = posts.map(post => `
      <article class="hub-post hub-post-card" data-post-id="${esc(post.id)}" data-created="${esc(post.created_at)}" data-pinned="${post.is_pinned ? "1" : "0"}" data-sig="${hashText(JSON.stringify([post.body, post.like_count, post.liked_by_me, post.is_pinned, post.media_url, post.image_caption, postingAllowed, (post.comments || []).map(c => [c.id, c.body, c.like_count, c.liked_by_me, c.member_name, c.member_badge]), post.member_name, post.member_badge, post.can_moderate]))}">
        ${post.is_pinned ? '<span class="cm-pill">Pinned</span>' : ""}
        <div class="hub-post-head"><div class="hub-avatar">${post.member_avatar ? '<img src="' + esc(post.member_avatar) + '" alt="">' : esc((post.member_name || "P").trim().charAt(0).toUpperCase())}</div><div class="hub-author"><b>${esc(post.member_name || "PXS Member")} <span class="hub-member-badge">${esc(post.member_badge || "Copper")}</span></b><small>${esc(post.member_country || "")}${post.member_uid ? " · " + esc(post.member_uid) : ""}</small><time>${esc(time(post.created_at))}</time></div><button class="hub-report" type="button" data-report-type="post" data-report-id="${esc(post.id)}">Report</button></div>
        <p class="hub-post-body">${esc(post.body)}</p>
        ${mediaHtml(post)}
        <div class="hub-post-foot"><span>${post.comments.length} ${post.comments.length === 1 ? "reply" : "replies"}</span>${post.edited_at ? '<span class="hub-edited">Edited</span>' : ""}${post.user_id === session.user.id ? '<button type="button" class="hub-edit" data-edit-post="' + esc(post.id) + '">Edit</button><button type="button" class="hub-delete" data-delete-post="' + esc(post.id) + '">Remove your post</button>' : ""}${post.can_moderate ? '<button type="button" class="hub-delete" data-mod-inline data-target-type="post" data-target-id="' + esc(post.id) + '">Moderator remove</button>' : ""}</div>
        <div class="hub-like-row">${postingAllowed ? '<button type="button" class="cm-pin" data-cm-pin="' + esc(post.id) + '" data-pinned="' + (post.is_pinned ? "false" : "true") + '">' + (post.is_pinned ? "Unpin" : "Pin") + "</button>" : ""}<button type="button" class="hub-like ${post.liked_by_me ? "is-liked" : ""}" data-like-post="${esc(post.id)}" aria-pressed="${post.liked_by_me ? "true" : "false"}">${post.liked_by_me ? "♥ Liked" : "♡ Like"} <span>${Number(post.like_count||0)}</span></button></div>
        <div class="hub-comments">${post.comments.map(comment => commentHtml(comment, post.can_moderate)).join("")}</div>
        <form class="hub-reply-form" data-reply-post="${esc(post.id)}"><label class="sr-only" for="reply-${esc(post.id)}">Write a reply</label><input id="reply-${esc(post.id)}" name="body" maxlength="1000" placeholder="Write a thoughtful reply…" required><button type="submit">Reply</button></form>
      </article>`).join("");
    patchFeed(feed, rendered, posts);
  }
  let feedMemo = null;
  const profileCache = new Map();
  function getFeedCached(force) {
    const now = Date.now();
    if (!force && feedMemo && feedMemo.gen === identityGeneration && now - feedMemo.at < 6000) return feedMemo.promise;
    const memo = { at: now, gen: identityGeneration, promise: api("feed") };
    memo.promise.catch(() => { if (feedMemo === memo) feedMemo = null; });
    feedMemo = memo;
    return memo.promise;
  }
  window.PXSCommunityFeed = function () { return getFeedCached(false); };
  async function loadFeed(quiet = false) {
    if (busy) { pendingReload = true; return; }
    const generation = identityGeneration;
    busy = true;
    if (!quiet) status("Loading community posts…");
    try {
      const data = await getFeedCached(true);
      if (generation !== identityGeneration) return;
      const posts = data.posts || [];
      const currentPostIds = new Set(posts.map(post => String(post.id)));
      if (previousPostIds && typeof window.PXSNotify === "function") {
        const newest = posts.filter(post => !previousPostIds.has(String(post.id)) && post.user_id !== session?.user?.id);
        if (newest.length) window.PXSNotify("posts", newest.length === 1 ? "A new community post is available." : `${newest.length} new community posts are available.`);
      }
      previousPostIds = currentPostIds;
      const ids = [...new Set(posts.flatMap(post => [post.user_id, ...(post.comments || []).map(comment => comment.user_id)]))];
      const missing = ids.filter(id => !profileCache.has(id));
      if (missing.length) {
        const rows = await auth.getPublicMemberProfiles(missing);
        if (generation !== identityGeneration) return;
        rows.forEach(row => profileCache.set(row.id, row));
      }
      const profiles = new Map(ids.filter(id => profileCache.has(id)).map(id => [id, profileCache.get(id)]));
      const enriched = posts.map(post => {
        const p = profiles.get(post.user_id) || {};
        return {...post, member_name:p.display_name || p.nickname || post.member_name, member_badge:p.badge_name || "Copper", member_country:p.country || "", member_uid:p.uid_number || "", member_avatar:p.avatar_url || null, can_moderate:Boolean(data.can_moderate),
          comments:(post.comments || []).map(comment => { const cp=profiles.get(comment.user_id)||{}; return {...comment,member_avatar:cp.avatar_url || "",member_name:cp.display_name || cp.nickname || comment.member_name,member_badge:cp.badge_name||"Copper"}; })};
      });
      const mediaById = typeof window.PXSMediaMeta === "function" ? await window.PXSMediaMeta(posts.map(post => post.id)).catch(() => new Map()) : new Map();
      if (generation !== identityGeneration) return;
      enriched.forEach(post => { const m = mediaById.get(String(post.id)); if (m) Object.assign(post, { media_type: m.media_type, media_url: m.media_url, image_caption: m.image_caption, is_pinned: m.is_pinned }); });
      enriched.sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned)));
      renderFeed(enriched);
      if (!quiet) status("Community feed updated " + time(data.refreshed_at));
    } catch (error) {
      if (!quiet) status(error.message, "error");
    } finally {
      if (generation === identityGeneration) {
        busy = false;
        if (pendingReload) { pendingReload = false; setTimeout(() => loadFeed(true), 0); }
      }
    }
  }
  // Only owner/admin accounts see the composer. Members read, reply and like.
  function setPostingAccess(canPost) {
    postingAllowed = canPost;
    const composer = $("#communityComposerWrap");
    const notice = $("#communityAdminOnly");
    if (composer) composer.hidden = !canPost;
    if (notice) notice.hidden = canPost || !session;
  }
  async function loadModeration() {
    const panel = $("#communityModeration");
    const generation = identityGeneration;
    try {
      const data = await api("admin_reports");
      if (generation !== identityGeneration) return;
      setPostingAccess(true);
      panel.hidden = false;
      const reports = data.reports || [];
      $("#communityReports").innerHTML = reports.length ? reports.map(report => `
        <article class="hub-report-card" data-report-card="${esc(report.id)}">
          <div><b>${esc(report.target_type)} reported by ${esc(report.reporter_name)}</b><time>${esc(time(report.created_at))}</time></div>
          <p>${esc(report.reason)}</p>
          <div class="hub-mod-actions">
            <button type="button" data-mod-hide data-target-type="${esc(report.target_type)}" data-target-id="${esc(report.target_id)}" data-report-id="${esc(report.id)}">Hide content</button>
            <button type="button" data-mod-remove data-target-type="${esc(report.target_type)}" data-target-id="${esc(report.target_id)}" data-report-id="${esc(report.id)}">Remove content</button>
            <button type="button" data-mod-dismiss data-report-id="${esc(report.id)}">Dismiss report</button>
          </div>
        </article>`).join("") : '<div class="hub-empty"><b>No open reports</b><span>Reported content will appear here for review.</span></div>';
    } catch (error) {
      if (generation === identityGeneration) setPostingAccess(false);
      if (generation === identityGeneration && !/administrator|access is required/i.test(error.message)) status(error.message, "error");
    }
  }
  async function submitPost(form) {
    const field = form.elements.body;
    const body = field.value.trim();
    if (!body) return;
    const button = form.querySelector("button[type=submit]");
    button.disabled = true; button.textContent = "Publishing…";
    try {
      await api("create_post",{body});
      field.value = "";
      status("Your post has been published.");
      await loadFeed(true);
    } catch (error) { status(error.message,"error"); }
    finally { button.disabled = false; button.textContent = "Publish post"; }
  }
  async function submitReply(form) {
    const postId = form.dataset.replyPost;
    const field = form.elements.body;
    const body = field.value.trim();
    if (!body) return;
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      await api("create_comment",{post_id:postId,body});
      field.value = "";
      // Show the reply at once; the reload below replaces it with the saved copy.
      const thread = form.closest(".hub-post")?.querySelector(".hub-comments");
      const me = profileCache.get(session?.user?.id) || {};
      if (thread) thread.insertAdjacentHTML("beforeend", commentHtml({id:"pending", pending:true, user_id:session?.user?.id, member_name:me.display_name || me.nickname || "You", member_badge:me.badge_name || "Copper", member_avatar:me.avatar_url || "", body, created_at:new Date().toISOString(), like_count:0, liked_by_me:false}, false));
      status("Your reply has been added.");
      await loadFeed(true);
    } catch (error) { status(error.message,"error"); }
    finally { button.disabled = false; }
  }
  // Editing your own post or reply: opens an inline editor in place. Saves go through the community API.
  function openEditor(node, kind, id) {
    if (!node || node.querySelector(".hub-edit-form")) return;
    const target = kind === "post" ? node.querySelector(".hub-post-body") : node.querySelector(":scope > p");
    if (!target) return;
    const original = target.textContent;
    const max = kind === "post" ? 2000 : 1000;
    const form = document.createElement("form");
    form.className = "hub-edit-form";
    form.dataset.editKind = kind;
    form.dataset.editId = id;
    form.dataset.original = original;
    form.innerHTML = `<label class="sr-only">Edit ${kind === "post" ? "post" : "reply"}</label><textarea name="body" maxlength="${max}" rows="3" required></textarea><div class="hub-edit-actions"><button type="button" data-edit-cancel>Cancel</button><button type="submit">Save</button></div>`;
    form.elements.body.value = original;
    target.replaceWith(form);
    form.elements.body.focus();
  }
  // Puts the body text back as a normal paragraph, closing the editor.
  function closeEditor(form, text) {
    const p = document.createElement("p");
    if (form.dataset.editKind === "post") p.className = "hub-post-body";
    p.textContent = text;
    form.replaceWith(p);
  }
  async function submitEdit(form) {
    const kind = form.dataset.editKind;
    const id = form.dataset.editId;
    const body = form.elements.body.value.trim();
    if (!body) return;
    const buttons = [...form.querySelectorAll("button")];
    buttons.forEach(button => { button.disabled = true; });
    try {
      if (kind === "post") await api("edit_own_post", { post_id: id, body });
      else await api("edit_own_comment", { comment_id: id, body });
      closeEditor(form, body);
      status("Your edit has been saved.");
      await loadFeed(true);
    } catch (error) {
      status(error.message, "error");
      buttons.forEach(button => { button.disabled = false; });
    }
  }
  root.addEventListener("click", event => {
    const editPost = event.target.closest("[data-edit-post]");
    const editComment = event.target.closest("[data-edit-comment]");
    const cancel = event.target.closest("[data-edit-cancel]");
    if (editPost) openEditor(editPost.closest(".hub-post"), "post", editPost.dataset.editPost);
    if (editComment) openEditor(editComment.closest(".hub-comment"), "comment", editComment.dataset.editComment);
    if (cancel) { const form = cancel.closest(".hub-edit-form"); if (form) closeEditor(form, form.dataset.original); }
  });
  root.addEventListener("click", event => { if (event.target.closest("#communityRefresh")) loadFeed(); });
  root.addEventListener("submit", event => {
    const postForm = event.target.closest("#communityPostForm");
    const replyForm = event.target.closest(".hub-reply-form");
    if (postForm) { event.preventDefault(); submitPost(postForm); }
    if (replyForm) { event.preventDefault(); submitReply(replyForm); }
    const editForm = event.target.closest(".hub-edit-form");
    if (editForm) { event.preventDefault(); submitEdit(editForm); }
  });
  root.addEventListener("click", async event => {
    const report = event.target.closest("[data-report-id][data-report-type]");
    const remove = event.target.closest("[data-delete-post]");
    const removeComment = event.target.closest("[data-delete-comment]");
    const like = event.target.closest("[data-like-post]");
    const commentLike = event.target.closest("[data-like-comment]");
    const modInline = event.target.closest("[data-mod-inline]");
    const hide = event.target.closest("[data-mod-hide]");
    const deleteContent = event.target.closest("[data-mod-remove]");
    const dismiss = event.target.closest("[data-mod-dismiss]");
    try {
      if (commentLike) {
        const result = await api("toggle_comment_like",{comment_id:commentLike.dataset.likeComment});
        commentLike.classList.toggle("is-liked",Boolean(result.liked));
        commentLike.setAttribute("aria-pressed",result.liked ? "true" : "false");
        commentLike.innerHTML = (result.liked ? "♥" : "♡") + " <span>" + Number(result.like_count||0) + "</span>";
      } else if (like) {
        const result = await api("toggle_like",{post_id:like.dataset.likePost});
        const post = like.closest(".hub-post");
        like.classList.toggle("is-liked",Boolean(result.liked));
        like.setAttribute("aria-pressed",result.liked ? "true" : "false");
        like.innerHTML = (result.liked ? "♥ Liked" : "♡ Like") + " <span>" + Number(result.like_count||0) + "</span>";
      } else if (removeComment) {
        if (!window.confirm("Delete your comment?")) return;
        await api("delete_own_comment",{comment_id:removeComment.dataset.deleteComment});
        status("Your comment has been deleted."); await loadFeed(true);
      } else if (modInline) {
        if (!window.confirm("Remove this community content?")) return;
        await api("admin_moderate_content",{target_type:modInline.dataset.targetType,target_id:modInline.dataset.targetId,status:"removed"});
        status("Content removed by moderator."); await loadFeed(true); await loadModeration();
      } else if (report) {
        const reason = window.prompt("Briefly explain why this content should be reviewed (10–500 characters):");
        if (reason === null) return;
        if (reason.trim().length < 10 || reason.trim().length > 500) throw new Error("Report reason must be 10–500 characters.");
        await api("report_content",{target_type:report.dataset.reportType,target_id:report.dataset.reportId,reason});
        status("Report submitted to the moderation queue.");
      } else if (remove) {
        if (!window.confirm("Remove this post from the community feed?")) return;
        await api("delete_own_post",{post_id:remove.dataset.deletePost});
        status("Your post has been removed.");
        await loadFeed(true);
      } else if (hide || deleteContent) {
        const button = hide || deleteContent;
        const statusValue = hide ? "hidden" : "removed";
        await api("admin_moderate_content",{target_type:button.dataset.targetType,target_id:button.dataset.targetId,status:statusValue});
        await api("admin_resolve_report",{report_id:button.dataset.reportId,status:"reviewed"});
        status("Content moderation decision saved.");
        await loadModeration(); await loadFeed(true);
      } else if (dismiss) {
        await api("admin_resolve_report",{report_id:dismiss.dataset.reportId,status:"dismissed"});
        status("Report dismissed.");
        await loadModeration();
      }
    } catch (error) { status(error.message,"error"); }
  });

  async function applySession(nextSession) {
    const nextUserId = nextSession?.user?.id || null;
    const changed = nextUserId !== activeUserId;
    session = nextSession || null;
    if (!changed) return;
    activeUserId = nextUserId;
    previousPostIds = null;
    identityGeneration += 1;
    busy = false;
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
    const composerAvatar = $(".hub-composer-top .hub-avatar");
    if (composerAvatar) composerAvatar.textContent = "P";
    $("#communityMemberName").textContent = "PXS Member";
    $("#communityFeed").innerHTML = '<div class="hub-empty">Loading posts…</div>';
    $("#communityMemberArea").hidden = !session;
    setPostingAccess(false);
    $("#communitySignIn").hidden = Boolean(session);
    if (!session) {
      status("Sign in to publish posts, reply and report content.");
      return;
    }
    const generation = identityGeneration;
    try {
      const profile = await auth.getMemberProfile();
      if (generation !== identityGeneration) return;
      $("#communityMemberName").textContent = profile.display_name || profile.nickname || "PXS Member";
      if (composerAvatar) {
        composerAvatar.textContent = "P";
        if (profile.avatar_url) composerAvatar.innerHTML = '<img src="' + esc(profile.avatar_url) + '" alt="">';
      }
    } catch (_) {
      if (generation === identityGeneration) $("#communityMemberName").textContent = "PXS Member";
    }
    if (generation !== identityGeneration) return;
    await Promise.all([loadFeed(), loadModeration()]);
    if (generation !== identityGeneration) return;
    refreshTimer = window.setInterval(() => {
      if (!document.hidden && generation === identityGeneration) loadFeed(true);
    }, 20000);
  }

  async function start() {
    if (!auth?.configured || !config.rewardsUrl || !config.rewardsKey) {
      $("#communitySignIn").hidden = false;
      status("Community service configuration is incomplete.","error");
      return;
    }
    try {
      auth.client.auth.onAuthStateChange((_event,nextSession) => {
        applySession(nextSession).catch(error => status(error.message || "Could not refresh account identity.","error"));
      });
      const {data,error} = await auth.getSession();
      if (error) throw error;
      await applySession(data?.session || null);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && session) { loadFeed(true); loadModeration(); }
      });
    } catch (error) { status(error.message || "Could not initialize Community Hub.","error"); }
  }
  start();
  window.addEventListener("pagehide", () => { if (refreshTimer) clearInterval(refreshTimer); });
})();
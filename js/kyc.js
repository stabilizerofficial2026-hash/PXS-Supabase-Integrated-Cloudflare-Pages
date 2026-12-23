// Light identity verification: member submission and admin review queue.
(() => {
  const config = window.PXS_SUPABASE_CONFIG || {};
  const statusEl = document.getElementById("kycStatus");
  const form = document.getElementById("kycForm");
  const submit = document.getElementById("kycSubmit");
  const adminSection = document.getElementById("kycAdmin");
  const adminStatus = document.getElementById("kycAdminStatus");
  const queue = document.getElementById("kycQueue");
  if (!statusEl || !form || !window.PXSAuth?.client) return;
  const MAX_BYTES = 5 * 1024 * 1024;
  const BUCKET = "kyc-documents";

  async function token() {
    const { data } = await window.PXSAuth.client.auth.getSession();
    const value = data?.session?.access_token;
    if (!value) throw new Error("Sign in to continue.");
    return value;
  }
  async function call(body) {
    const response = await fetch(config.rewardsUrl + "/functions/v1/pxs-kyc", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + await token() },
      body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Verification request failed.");
    return result;
  }
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function renderStatus(submission) {
    if (!submission) {
      statusEl.textContent = "Not submitted yet.";
      form.hidden = false;
      return;
    }
    if (submission.status === "pending") {
      statusEl.textContent = "Submitted. Waiting for review.";
      form.hidden = true;
    } else if (submission.status === "approved") {
      statusEl.textContent = "Verified.";
      form.hidden = true;
    } else {
      statusEl.textContent = "Not approved" + (submission.reject_reason ? ": " + submission.reject_reason : "") + ". You can submit again.";
      form.hidden = false;
    }
  }

  async function loadStatus() {
    try {
      const result = await call({ action: "status" });
      renderStatus(result.submission);
    } catch (error) {
      statusEl.textContent = error.message;
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const file = document.getElementById("kycFile").files[0];
    const dob = new Date(data.date_of_birth + "T00:00:00Z");
    const now = new Date();
    let age = now.getUTCFullYear() - dob.getUTCFullYear();
    if (now.getUTCMonth() < dob.getUTCMonth() || (now.getUTCMonth() === dob.getUTCMonth() && now.getUTCDate() < dob.getUTCDate())) age -= 1;
    if (Number.isNaN(dob.getTime()) || age < 18) { statusEl.textContent = "You must be 18 or older to submit."; return; }
    if (file && file.size > MAX_BYTES) { statusEl.textContent = "Documents must be 5 MB or smaller."; return; }
    submit.disabled = true;
    submit.textContent = "Submitting…";
    try {
      let idPath = null;
      if (file) {
        statusEl.textContent = "Uploading document…";
        const prepared = await call({ action: "prepare_upload", mime: file.type, size: file.size });
        const upload = await fetch(config.rewardsUrl + "/storage/v1/object/upload/sign/" + BUCKET + "/" + prepared.path + "?token=" + encodeURIComponent(prepared.token), {
          method: "PUT", headers: { "Content-Type": file.type, "x-upsert": "false" }, body: file
        });
        if (!upload.ok) throw new Error("The document could not be uploaded. Try again.");
        idPath = prepared.path;
      }
      const result = await call({
        action: "submit",
        full_legal_name: data.full_legal_name,
        date_of_birth: data.date_of_birth,
        nationality: data.nationality,
        country: data.country,
        address: data.address,
        id_type: data.id_type,
        id_path: idPath,
        consent: document.getElementById("kycConsent").checked
      });
      renderStatus(result.submission);
      form.reset();
    } catch (error) {
      statusEl.textContent = error.message;
    } finally {
      submit.disabled = false;
      submit.textContent = "Submit for review";
    }
  });

  function renderQueue(items) {
    if (!items.length) {
      queue.innerHTML = '<p class="mp-hint">No submissions are waiting for review.</p>';
      return;
    }
    queue.innerHTML = items.map(item => `
      <article class="kyc-item" data-id="${esc(item.id)}">
        <b>${esc(item.full_legal_name)}</b>
        <p class="mp-hint">DOB ${esc(item.date_of_birth)} · ${esc(item.nationality)} · ${esc(item.country)} · ${esc(item.id_type)}</p>
        <p class="mp-hint">${esc(item.address)}</p>
        ${item.id_url ? `<p><a href="${esc(item.id_url)}" target="_blank" rel="noopener noreferrer">View ID document (5 minutes)</a></p>` : "<p class=\"mp-hint\">No document attached.</p>"}
        <label>Reason (required to reject)<input class="kyc-reason" maxlength="300" type="text"></label>
        <div class="kyc-actions"><button type="button" data-kyc-decide="approved">Approve</button><button type="button" data-kyc-decide="rejected">Reject</button></div>
      </article>`).join("");
  }

  async function loadAdmin() {
    try {
      const result = await call({ action: "admin_list" });
      adminSection.hidden = false;
      adminStatus.textContent = "";
      renderQueue(result.items || []);
    } catch (error) {
      adminSection.hidden = true;
    }
  }

  queue?.addEventListener("click", async event => {
    const button = event.target.closest("[data-kyc-decide]");
    if (!button) return;
    const card = button.closest(".kyc-item");
    const decision = button.dataset.kycDecide;
    const reason = card.querySelector(".kyc-reason").value.trim();
    button.disabled = true;
    try {
      await call({ action: "admin_decide", submission_id: card.dataset.id, decision, reason: decision === "rejected" ? reason : null });
      adminStatus.textContent = decision === "approved" ? "Approved." : "Rejected.";
      await loadAdmin();
    } catch (error) {
      adminStatus.textContent = error.message;
      button.disabled = false;
    }
  });

  loadStatus();
  loadAdmin();
})();

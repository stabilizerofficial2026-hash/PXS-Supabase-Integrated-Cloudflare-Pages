(() => {
  'use strict';
  const config = window.PXS_SUPABASE_CONFIG || {};
  const sdk = window.supabase;
  const configured = Boolean(config.url && config.anonKey && sdk?.createClient);
  // Free, browser-side breach check (Have I Been Pwned Pwned Passwords, k-anonymity).
  // Only the first 5 characters of the SHA-1 hash leave the browser. If the check
  // cannot run (offline, blocked), sign-up is not blocked; the rule still applies to the
  // password itself, which the user chooses.
  const MIN_PASSWORD_LENGTH = 8;
  async function assertPasswordAcceptable(password) {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    if (!window.crypto?.subtle) return;
    try {
      const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password));
      const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      const prefix = hex.slice(0, 5);
      const suffix = hex.slice(5);
      const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
        headers: { 'Add-Padding': 'true' },
        credentials: 'omit',
      });
      if (!res.ok) return;
      const body = await res.text();
      const found = body.split('\n').some((line) => line.split(':')[0].trim() === suffix && Number(line.split(':')[1]) > 0);
      if (found) throw new Error('This password appears in a known data breach. Please choose a different password.');
    } catch (err) {
      if (err instanceof Error && /breach|at least/.test(err.message)) throw err;
      // Network or service failure: do not block the member.
    }
  }
  if (!configured) {
    window.PXSAuth = { configured: false };
    return;
  }
  const client = sdk.createClient(config.url, config.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  client.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') window.dispatchEvent(new Event('pxs-password-recovery'));
  });
  window.PXSAuth = {
    configured: true,
    client,
    async submit({ mode, email, password, fullName }) {
      if (mode === 'register') {
        await assertPasswordAcceptable(password);
        // Registration must never inherit the currently signed-in owner's session.
        // Supabase signUp may return no new session when email confirmation is enabled;
        // without this local sign-out, the previous account can remain active and
        // make a newly registered member appear as the owner in the app.
        const { data: existingSession, error: sessionLookupError } = await client.auth.getSession();
        if (sessionLookupError) throw sessionLookupError;
        if (existingSession?.session) {
          const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
          if (signOutError) throw signOutError;
        }
        const referralCode = new URLSearchParams(location.search).get('ref') || (() => { try { return sessionStorage.getItem('pxs_pending_referral'); } catch (_) { return null; } })();
        const { data, error } = await client.auth.signUp({
          email, password,
          options: {
            data: { full_name: fullName, referral_code: referralCode || null },
            emailRedirectTo: `${location.origin}/login.html`
          }
        });
        if (error) throw error;
        try { sessionStorage.removeItem('pxs_pending_referral'); } catch (_) {}
        return { message: data.session
          ? 'Account created. You are signed in.'
          : 'If this address can be registered, check your inbox for a confirmation email. If you already have an account, log in or use Forgot password.',
          redirect: Boolean(data.session), needsEmailConfirmation: !data.session };
      }
      if (mode === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}${location.pathname.replace(/login\.html$/, 'login.html')}`
        });
        if (error) throw error;
        return { message: 'If the address is registered, a password reset email has been sent.' };
      }
      if (mode === 'update') {
        await assertPasswordAcceptable(password);
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        return { message: 'Password updated. You can now sign in.', redirect: false };
      }
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return { message: 'Signed in. Opening your PXS dashboard.', redirect: true };
    },
    async signInWithProvider(provider) {
      if (!["google","apple"].includes(provider)) throw new Error("Unsupported sign-in provider.");
      const { data, error } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo: location.origin + "/dashboard.html" }
      });
      if (error) throw error;
      return data;
    },
    async getPublicMemberProfiles(ids) {
      const uniqueIds = [...new Set((ids || []).filter(id => typeof id === "string"))];
      if (!uniqueIds.length) return [];
      const { data, error } = await client.from("member_profiles").select("id,nickname,display_name,country,uid_number,badge_name,avatar_url").in("id", uniqueIds);
      if (error) throw error;
      return data || [];
    },
    async getMemberProfile() {
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError || !userData?.user) throw userError || new Error("Sign in to view your profile.");
      const { data, error } = await client.from("member_profiles").select("id,nickname,display_name,country,uid_number,badge_name,avatar_url,avatar_upload_count,created_at").eq("id", userData.user.id).single();
      if (error) throw error;
      return data;
    },
    async updateMemberProfile({ nickname, country }) {
      const { data, error } = await client.rpc("pxs_update_my_member_profile", {
        p_nickname: nickname,
        p_country: country || null
      });
      if (error) throw error;
      const profile = Array.isArray(data) ? data[0] : data;
      if (!profile?.id || !profile?.nickname) throw new Error("The profile update returned no member identity.");
      // member_profiles in Project A is the source of truth. Mirror the saved
      // identity to Project B using the verified current session; auth metadata
      // is intentionally not used as a public-name source.
      let syncPending = false;
      try {
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        const session = sessionData?.session;
        if (sessionError || !session?.access_token) throw sessionError || new Error("Session expired.");
        if (!config.rewardsUrl || !config.rewardsKey) throw new Error("Rewards sync is not configured.");
        const response = await fetch(`${config.rewardsUrl}/functions/v1/pxs-rewards-api`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: config.rewardsKey,
            Authorization: `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ action: "sync_profile" })
        });
        if (!response.ok) throw new Error("Rewards profile sync failed.");
      } catch (syncError) {
        syncPending = true;
        console.warn("PXS profile saved in the identity service; rewards mirror sync is pending.", syncError);
      }
      return { ...profile, syncPending };
    },
    async uploadMemberAvatar(file) {
      const { data: userData, error: userError } = await client.auth.getUser();
      if (userError || !userData?.user) throw userError || new Error("Sign in to upload a profile image.");
      if (!file || !["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("Choose a JPG, PNG or WebP image.");
      if (file.size > 2 * 1024 * 1024) throw new Error("Profile images must be 2 MB or smaller.");
      const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
      const path = userData.user.id + "/" + crypto.randomUUID() + "." + ext;
      const { error } = await client.storage.from("member-avatars").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      return await this.getMemberProfile();
    },
    async signOut() { return client.auth.signOut(); },
    async getSession() { return client.auth.getSession(); },
    async getUser() { return client.auth.getUser(); },
    async getSummary() {
      const { data, error } = await client.rpc('get_my_px_summary');
      if (error) throw error;
      return data;
    }
  };
})();

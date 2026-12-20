(() => {
  'use strict';
  const config = window.PXS_SUPABASE_CONFIG || {};
  const sdk = window.supabase;
  const configured = Boolean(config.url && config.anonKey && sdk?.createClient);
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
          redirect: Boolean(data.session) };
      }
      if (mode === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}${location.pathname.replace(/login\.html$/, 'login.html')}`
        });
        if (error) throw error;
        return { message: 'If the address is registered, a password reset email has been sent.' };
      }
      if (mode === 'update') {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        return { message: 'Password updated. You can now sign in.', redirect: false };
      }
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return { message: 'Signed in. Opening your PXS dashboard.', redirect: true };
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

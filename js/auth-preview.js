(() => {
  'use strict';
  const form = document.getElementById('authForm');
  const card = document.querySelector('.pxs-auth-card');
  const title = document.getElementById('authTitle');
  const description = document.getElementById('authDescription');
  const submit = document.getElementById('authSubmit');
  const switchText = document.getElementById('authSwitchText');
  const message = document.getElementById('authMessage');
  const confirmField = document.querySelector('.pxs-confirm-field');
  const nameField = document.querySelector('.pxs-name-field');
  const termsField = document.getElementById('termsField');
  const passwordHint = document.getElementById('passwordHint');
  const password = document.getElementById('authPassword');
  const confirm = document.getElementById('authConfirm');
  const name = document.getElementById('authName');
  const passwordLabel = document.getElementById('passwordFieldLabel');
  const remember = document.querySelector('.pxs-remember');
  const forgot = document.querySelector('.pxs-link-btn[data-auth-mode="forgot"]');
  const tabs = document.querySelector('.pxs-auth-tabs');
  const captchaBox = document.getElementById('authTurnstile');
  const captchaScript = document.getElementById('pxsTurnstileScript');
  const captchaSiteKey = window.PXS_SUPABASE_CONFIG?.captchaSiteKey;
  let captchaToken = null;
  let captchaWidgetId = null;
  let captchaReady = false;
  let captchaLoadError = false;
  let mode = 'login';

  function setMode(next) {
    mode = next;
    const activeTab = mode === 'forgot' ? 'login' : mode;
    card.classList.toggle('is-register', mode === 'register');
    card.classList.toggle('is-forgot', mode === 'forgot');
    document.querySelectorAll('.pxs-auth-tabs [data-auth-mode]').forEach(button => {
      const active = button.dataset.authMode === activeTab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    message.textContent = window.PXSAuth?.configured ? 'Secure Supabase authentication is enabled.' : 'Frontend preview only — authentication is not connected.';
    message.classList.remove('is-warning');
    confirmField.hidden = !['register', 'update'].includes(mode);
    nameField.hidden = mode !== 'register';
    termsField.hidden = mode !== 'register';
    passwordHint.hidden = !['register', 'update'].includes(mode);
    passwordLabel.hidden = mode === 'forgot';
    captchaBox.hidden = mode === 'update';
    remember.hidden = mode !== 'login';
    forgot.hidden = mode !== 'login';
    name.required = mode === 'register';
    password.required = !['forgot'].includes(mode);
    confirm.required = ['register', 'update'].includes(mode);
    document.getElementById('acceptTerms').required = mode === 'register';
    password.minLength = ['register', 'update'].includes(mode) ? 8 : 0;
    password.autocomplete = ['register', 'update'].includes(mode) ? 'new-password' : 'current-password';
    document.title = mode === 'register' ? 'PXS | Register Preview' : mode === 'forgot' ? 'PXS | Password Reset Preview' : 'PXS | Login Preview';

    if (mode === 'register') {
      title.textContent = 'Create your account';
      description.textContent = 'Join the PXS global digital economic network. If another account is signed in on this device, it will be signed out first.';
      submit.textContent = 'Create Account';
      switchText.innerHTML = 'Already have an account? <button type="button" data-auth-mode="login">Log In</button>';
    } else if (mode === 'forgot') {
      title.textContent = 'Reset password';
      description.textContent = 'Enter your email address to request a password reset.';
      submit.textContent = 'Request reset';
      switchText.innerHTML = 'Remember your password? <button type="button" data-auth-mode="login">Log In</button>';
    } else if (mode === 'update') {
      title.textContent = 'Choose a new password';
      description.textContent = 'Set a new password for your PXS account.';
      submit.textContent = 'Update Password';
      switchText.textContent = 'Use your new password the next time you log in.';
    } else {
      title.textContent = 'Welcome back';
      description.textContent = 'Sign in to explore your PXS experience.';
      submit.textContent = 'Log In';
      switchText.innerHTML = 'Don\'t have an account? <button type="button" data-auth-mode="register">Register</button>';
    }
  }

  function authErrorMessage(error) {
    const code = String(error?.code || error?.error_code || '');
    const messageText = String(error?.message || '');
    if (code === 'over_email_send_rate_limit' || /email rate limit exceeded/i.test(messageText)) {
      return 'PXS email limit reached. Supabase\'s built-in email service has a project-wide hourly sending limit. Please stop retrying and wait for the limit to reset, or ask the project owner to configure custom SMTP. This is an email-provider limit, not a problem with your password or referral code.';
    }
    if (code === 'email_address_invalid') {
      return 'This email address was rejected by the email provider. Check the spelling and use a valid email address.';
    }
    if (code === 'email_address_not_authorized') {
      return 'The current Supabase test email service only sends to approved project team addresses. Public registration requires custom SMTP.';
    }
    if (code === 'user_already_exists' || /user already registered/i.test(messageText)) {
      return 'This account may already exist. Try logging in or use Forgot password if you cannot access it.';
    }
    if (code === 'invalid_credentials') {
      return 'Email or password is incorrect. Check your details and try again.';
    }
    return messageText || 'Authentication failed. Please try again.';
  }

  document.addEventListener('click', event => {
    const modeButton = event.target.closest('[data-auth-mode]');
    if (modeButton) setMode(modeButton.dataset.authMode);
    const toggle = event.target.closest('[data-toggle-password]');
    if (toggle) {
      const field = document.getElementById(toggle.dataset.togglePassword);
      const reveal = field.type === 'password';
      field.type = reveal ? 'text' : 'password';
      toggle.setAttribute('aria-pressed', String(reveal));
      toggle.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
      toggle.textContent = reveal ? '◎' : '◉';
    }
  });

  document.querySelectorAll('[data-oauth-provider]').forEach(button => {
    button.addEventListener('click', async () => {
      const provider = button.dataset.oauthProvider;
      const original = button.textContent;
      button.disabled = true;
      button.textContent = 'Connecting…';
      try {
        if (!window.PXSAuth?.configured) throw new Error('Secure sign-in is not configured.');
        await window.PXSAuth.signInWithProvider(provider);
      } catch (error) {
        message.textContent = /provider is not enabled|Unsupported provider/i.test(error.message)
          ? provider[0].toUpperCase() + provider.slice(1) + ' sign-in is not enabled in Supabase yet. Provider credentials must be configured first.'
          : (error.message || 'Could not start social sign-in.');
        message.classList.add('is-warning');
        button.disabled = false;
        button.textContent = original;
      }
    });
  });

  document.getElementById('togglePassword').addEventListener('click', event => {
    const button = event.currentTarget;
    const reveal = password.type === 'password';
    password.type = reveal ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(reveal));
    button.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
    button.textContent = reveal ? '◎' : '◉';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (['register', 'update'].includes(mode) && password.value !== confirm.value) {
      message.textContent = 'The passwords do not match. Please check them and try again.';
      message.classList.add('is-warning');
      confirm.focus();
      return;
    }
    if (!window.PXSAuth?.configured) {
      message.textContent = mode === 'forgot'
        ? 'Supabase is not configured. No reset email has been sent.'
        : 'Supabase is not configured. No account was created and no sign-in was performed.';
      message.classList.add('is-warning');
      return;
    }
    // Read the token from Turnstile at submit time as well as from its callback.
    // This avoids a stale local callback state blocking a completed challenge.
    if (mode !== 'update' && captchaWidgetId !== null && window.turnstile) {
      try {
        const liveToken = window.turnstile.getResponse(captchaWidgetId);
        if (liveToken) captchaToken = liveToken;
      } catch (_) {}
    }
    if (mode !== 'update' && (!captchaReady || captchaWidgetId === null || !captchaToken)) {
      message.textContent = captchaLoadError
        ? 'Cloudflare verification could not load. Please open this page in Chrome or another full browser, then refresh.'
        : !captchaReady || captchaWidgetId === null
          ? 'Cloudflare security check is still loading. Wait a few seconds and refresh if it does not appear.'
          : 'Please complete the Cloudflare checkbox/challenge and wait for its verified checkmark before signing in.';
      message.classList.add('is-warning');
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Please wait…';
    message.classList.remove('is-warning');
    try {
      const result = await window.PXSAuth.submit({
        mode,
        email: document.getElementById('authEmail').value.trim(),
        password: password.value,
        fullName: name.value.trim(),
        captchaToken
      });
      message.textContent = result.message;
      if (result.redirect) setTimeout(() => { location.href = 'dashboard.html'; }, 900);
    } catch (error) {
      message.textContent = authErrorMessage(error);
      message.classList.add('is-warning');
    } finally {
      if (mode !== 'update' && captchaWidgetId !== null && window.turnstile) {
        try { window.turnstile.reset(captchaWidgetId); } catch (_) {}
        captchaToken = null;
      }
      submit.disabled = false;
      submit.textContent = mode === 'register' ? 'Create Account' : mode === 'forgot' ? 'Request reset' : mode === 'update' ? 'Update Password' : 'Log In';
    }
  });
  function initPxsTurnstile() {
    if (!captchaBox || !captchaSiteKey || captchaWidgetId !== null) return;
    if (!window.turnstile || typeof window.turnstile.render !== 'function') return;
    try {
      captchaWidgetId = window.turnstile.render(captchaBox, {
        sitekey: captchaSiteKey,
        action: 'pxs_auth',
        retry: 'auto',
        'refresh-expired': 'auto',
        'refresh-timeout': 'auto',
        callback: token => {
          captchaToken = token;
          captchaReady = Boolean(token);
          captchaLoadError = false;
          message.textContent = 'Cloudflare verification completed. You can now sign in.';
          message.classList.remove('is-warning');
        },
        'expired-callback': () => {
          captchaToken = null;
          captchaReady = true;
          message.textContent = 'Cloudflare verification expired. Please complete the check again.';
        },
        'error-callback': code => {
          captchaToken = null;
          captchaReady = false;
          captchaLoadError = true;
          console.error('[PXS Auth] Turnstile challenge error:', code);
          message.textContent = 'Cloudflare security check encountered a browser or network error. Refresh the page or open it in Chrome.';
          message.classList.add('is-warning');
        }
      });
      captchaReady = captchaWidgetId !== undefined && captchaWidgetId !== null;
      captchaLoadError = false;
    } catch (error) {
      captchaWidgetId = null;
      captchaReady = false;
      captchaLoadError = true;
      console.error('[PXS Auth] Turnstile initialization failed:', error);
      message.textContent = 'Cloudflare security check could not initialize. Refresh the page or open it in Chrome.';
      message.classList.add('is-warning');
    }
  }
  // Cloudflare's explicit onload callback is the primary initialization path.
  // The load-event and immediate checks cover cached scripts and browser timing races.
  window.onPxsTurnstileLoad = initPxsTurnstile;
  captchaScript?.addEventListener('error', () => {
    captchaLoadError = true;
    captchaReady = false;
    message.textContent = 'Cloudflare security check could not load. Check your connection or open this page in Chrome.';
    message.classList.add('is-warning');
  }, { once: true });
  captchaScript?.addEventListener('load', initPxsTurnstile, { once: true });
  if (window.turnstile) initPxsTurnstile();

  setMode('login');
  window.addEventListener('pxs-password-recovery', () => setMode('update'));
})();

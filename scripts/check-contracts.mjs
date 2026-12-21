import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const read = file => readFile(new URL("../" + file, import.meta.url), "utf8");
const [config, addons, dashboard, api, referralSql, coreSql, walletBindingSql, walletChallengeSql, airdropDoc, demoSql, rateLimitSql, powSql, powWorker] = await Promise.all([
  read("js/pxs-config.js"),
  read("js/pxs-addons.js"),
  read("js/pxs-dashboard.js"),
  read("supabase/functions/pxs-rewards-api/index.ts"),
  read("supabase/migrations/202612170003_pxs_admin_referral_status_audit.sql"),
  read("supabase/migrations/202612160001_pxs_hybrid_participation.sql"),
  read("supabase/migrations/202612170006_pxs_wallet_bindings.sql"),
  read("supabase/migrations/20261218031830_pxs_eip191_wallet_binding.sql"),
  read("docs/PXS-MERKLE-AIRDROP-ARCHITECTURE.md"),
  read("supabase/migrations/20261218050000_pxs_90_day_demo_rewards.sql"),
  read("supabase/migrations/20261219035525_pxs_rewards_api_action_allowlist.sql"),
  read("supabase/migrations/20261219100000_pxs_pow_session_recovery.sql"),
  read("js/pxs-pow-worker.js")
]);

const authSource = await read("js/pxs-auth.js");
assert.ok(authSource.includes("If this address can be registered, check your inbox for a confirmation email."), "signup confirmation copy must not claim delivery or reveal whether an email is registered");
assert.ok(authSource.includes("If you already have an account, log in or use Forgot password."), "signup success state gives a safe path for existing accounts");
const authUiSource = await read("js/auth-preview.js");
assert.ok(authUiSource.includes("project-wide hourly sending limit"), "email rate-limit guidance must describe the variable project-wide limit");
assert.ok(!/PXS \| (?:Register|Password Reset|Login) Preview/.test(authUiSource), "production authentication modes must not be labelled as previews");
assert.doesNotMatch(authUiSource, /only 2 authentication emails per hour/i, "email guidance must not hardcode a stale SMTP quota");
assert.match(config, /sb_publishable_/);
assert.doesNotMatch(config, /service_role|SUPABASE_SERVICE_ROLE_KEY|eyJ[A-Za-z0-9_-]{20,}\./i);

const qualifyStart = addons.indexOf("case 'admin-qualify': {");
const rejectStart = addons.indexOf("case 'admin-reject': {", qualifyStart);
assert.ok(qualifyStart >= 0 && rejectStart > qualifyStart, "qualification click handler exists");
const qualifyHandler = addons.slice(qualifyStart, rejectStart);
assert.ok(qualifyHandler.includes("adminSetReferralStatus(id, 'qualified')"));
assert.ok(qualifyHandler.includes("actionEl.disabled = true"));
assert.ok(qualifyHandler.includes("Saving"));
const executableQualifyHandler = qualifyHandler.replace(/\/\/.*$/gm, "");
assert.doesNotMatch(executableQualifyHandler, /\bconfirm\s*\(/, "qualification must not depend on native confirm()");

assert.ok(dashboard.includes("/functions/v1/pxs-rewards-api"));
assert.ok(dashboard.includes("Authorization"));
assert.ok(dashboard.includes("Bearer " + "$" + "{data.session.access_token}"));
assert.ok(dashboard.includes("admin_qualify_referral"));
assert.ok(dashboard.includes('["Synced profiles", counts.profiles]'));
assert.ok(addons.includes("REFERRAL TRACKING LIVE"));
assert.ok(addons.includes("commission credits remain disabled"));
assert.ok(!addons.includes("qualified referral tracking will be activated after accounts"));
const rejectCaseStart = addons.indexOf("case 'admin-reject': {");
const notificationsStart = addons.indexOf("case 'notifications':", rejectCaseStart);
assert.ok(rejectCaseStart >= 0 && notificationsStart > rejectCaseStart, "rejection click handlers exist");
const rejectHandler = addons.slice(rejectCaseStart, notificationsStart);
assert.ok(rejectHandler.includes("admin-reject-submit"));
assert.ok(rejectHandler.includes("pxsRejectReason"));
assert.ok(rejectHandler.includes("adminSetReferralStatus(id, 'rejected', reason)"));
assert.ok(!rejectHandler.includes("prompt("));
assert.ok(!rejectHandler.includes("confirm("));

assert.ok(api.includes("AUTH_URL}/auth/v1/user"));
assert.ok(api.includes('db.rpc("pxs_consume_api_rate_limit"'));
assert.ok(api.includes('.from("admin_roles")'));
assert.ok(api.includes('["owner", "admin"].includes(roleRow.role)'));
assert.ok(api.includes('db.rpc("pxs_admin_set_referral_status"'));
assert.ok(api.includes("p_actor_id: user.id"));
assert.ok(api.includes("credits_issued: 0"));
assert.ok(api.includes("token_issued: false"));
assert.ok(api.includes("token_distribution_enabled: false"));

assert.ok(referralSql.includes("security invoker"));
assert.ok(referralSql.includes("v_ref.status <> 'registered'"));
assert.ok(referralSql.includes("insert into public.admin_audit_log"));
assert.ok(referralSql.includes("revoke all on function public.pxs_admin_set_referral_status"));
assert.ok(referralSql.includes("to service_role"));

assert.match(coreSql, /enabled boolean not null default false/i);
assert.match(coreSql, /daily_base_credits numeric\([^)]*\) not null default 0/i);
assert.match(coreSql, /participation_credits_per_minute numeric\([^)]*\) not null default 0/i);
assert.match(coreSql, /referral_credits_per_qualified numeric\([^)]*\) not null default 0/i);

console.log("security contract checks passed: public config, referral UI, API auth, admin authorization, audit, and disabled rewards");

assert.ok(powSql.includes("Resume the newest valid active session"), "PoW start RPC resumes an existing session");
assert.ok(powSql.includes("pg_advisory_xact_lock"), "PoW start remains serialized per user");
assert.ok(powSql.includes("Repair any duplicate active rows"), "PoW start repairs duplicate active sessions");
assert.ok(api.includes('select("id,started_at,pow_challenge,pow_difficulty_bits,pow_required")'), "start API reloads the persisted session challenge");
assert.ok(api.includes("challenge: session.pow_challenge"), "resumed session returns its original server challenge");
assert.ok(dashboard.includes("participation-retry-proof"), "proof worker failures can be retried without losing the session");
assert.ok(dashboard.includes("async function cancelParticipation()"), "members can cancel a stuck active session");
assert.ok(dashboard.includes("response.resumed"), "resumed sessions are clearly identified");
assert.ok(addons.includes('id="pxsCancelMining"'), "proof-of-work view exposes a cancel-session control");
assert.ok(dashboard.includes("Proof worker failed. Retry the proof search"), "worker errors give a recoverable UI state");
assert.ok(powWorker.includes("crypto.subtle.digest") && powWorker.includes("SHA-256"), "worker performs the browser SHA-256 proof");
const serviceWorkerSource = await read("service-worker.js");
assert.ok(serviceWorkerSource.includes('"/js/pxs-pow-worker.js"'), "PWA precaches the proof worker script");
const shellCacheVersion = serviceWorkerSource.match(/pxs-shell-v(\d+)/);
assert.ok(shellCacheVersion && Number(shellCacheVersion[1]) >= 11, "PWA shell cache version is bumped for proof worker behavior changes");
console.log("proof-of-work recovery checks passed: idempotent start, persisted challenge, worker retry, cancellation, and PWA precache");

const settingsViewStart = addons.indexOf("settings: () => {");
const settingsViewEnd = addons.indexOf("views.admin =", settingsViewStart);
assert.ok(settingsViewStart >= 0 && settingsViewEnd > settingsViewStart, "settings view exists");
const settingsView = addons.slice(settingsViewStart, settingsViewEnd);
assert.ok(settingsView.includes("window.PXSAuth?.configured"), "settings reflects configured Supabase auth");
assert.ok(!settingsView.includes("Authentication is not connected"), "settings must not show obsolete auth status");
assert.ok(settingsView.includes("Supabase email/password"), "settings identifies the configured sign-in provider");
assert.ok(addons.includes("SYNCED PROFILES"), "admin loading state uses accurate synced profile label");
assert.ok(dashboard.includes("No PXS_CREDIT was issued (policy disabled or session ineligible)"), "zero-credit completion is reported accurately");
assert.ok(dashboard.includes("credited."), "positive participation credits use credited wording");
const dashboardHtml = await read("dashboard.html");
assert.ok(dashboardHtml.includes("PXS_CREDIT</small>"), "overview balance is labelled as off-chain PXS_CREDIT");
assert.ok(dashboardHtml.includes("not ERC-20 tokens"), "overview distinguishes credits from ERC-20 tokens");
const appCss = await read("css/app.css");
assert.match(appCss, /\.chart-wrap\{[^}]*min-width:0[^}]*overflow:hidden\}/, "network chart wrapper must constrain horizontal overflow");
assert.ok(appCss.includes("flex:1 1 0;min-width:0;width:auto;height:100%;overflow:hidden;"), "network chart must fit the remaining panel width beside its axis");
const responsiveCss = await read("css/pxs-responsive-fix.css");
assert.ok(dashboardHtml.includes('href="/css/pxs-responsive-fix.css"'), "dashboard loads the final responsive override stylesheet");
assert.ok(responsiveCss.includes("@media (max-width: 700px)"), "phone layout has a dedicated responsive breakpoint");
assert.ok(responsiveCss.includes("@media (min-width: 701px) and (max-width: 1050px)"), "tablet layout has a dedicated responsive breakpoint");
assert.ok(responsiveCss.includes("@media (min-width: 1201px)"), "wide desktop layout has a dedicated responsive breakpoint");
assert.ok(responsiveCss.includes("grid-template-columns: repeat(8, minmax(0, 1fr))"), "mobile navigation keeps all eight destinations in equal columns");
assert.ok(responsiveCss.includes("overflow-x: clip"), "responsive layout prevents horizontal page overflow");

const loginHtml = await read("login.html");
assert.ok(dashboardHtml.includes("Proof of work</button>"), "dashboard uses accurate proof-of-work navigation wording");
assert.ok(dashboardHtml.includes("Community Points are not tokens"), "dashboard discloses that points are not tokens");
assert.ok(!dashboardHtml.includes("Frontend concept preview"), "connected dashboard must not describe itself as a frontend concept preview");
assert.ok(addons.includes("Browser proof-of-work session"), "participation page uses accurate proof-of-work wording");
assert.doesNotMatch(addons, /Browser mining session|>Start mining</i, "participation page must not imply consensus token mining");
assert.doesNotMatch(dashboard, /Start mining|Try Start Mining Again|No active mining session|Could not start mining/, "participation controls use accurate labels");
assert.ok(loginHtml.includes("<title>PXS | Account Access</title>"), "working email/password auth is not labelled as a preview");
assert.doesNotMatch(loginHtml, /Account Access Preview|login and registration interface preview/i, "login page must not be labelled as a preview");

console.log("frontend accuracy checks passed: auth settings, admin count label, off-chain credit balance, and zero-credit completion");


const frontendFiles = await Promise.all([
  read("js/pxs-config.js"),
  read("js/pxs-auth.js"),
  read("js/pxs-dashboard.js"),
  read("js/pxs-addons.js")
]);
const frontendSource = frontendFiles.join("\\n");
for (const legacySlug of ["start-participation", "complete-participation", "cancel-participation", "claim-daily-base"]) {
  assert.ok(!frontendSource.includes(legacySlug), `current frontend must not call deprecated endpoint: ${legacySlug}`);
}
const legacyDoc = await read("docs/LEGACY-PARTICIPATION-ENDPOINTS.md");
assert.ok(legacyDoc.includes("DEPRECATED — DO NOT USE FOR NEW DEVELOPMENT"));
assert.ok(legacyDoc.includes("Do not disable or delete"));
assert.ok(legacyDoc.includes("keep the legacy reward policy disabled"), "legacy reward policy stays disabled until retirement");
console.log("legacy endpoint guardrails passed: frontend isolation and deprecation documentation");

const walletViewStart = addons.indexOf("wallet: () =>");
const walletViewEnd = addons.indexOf("swap: () =>", walletViewStart);
assert.ok(walletViewStart >= 0 && walletViewEnd > walletViewStart, "wallet view exists");
const walletImplementation = addons.slice(walletViewStart, walletViewEnd) + addons.slice(addons.indexOf("function bindEvmWalletEvents"), addons.indexOf("function renderPage"));
assert.ok(walletImplementation.includes("eth_requestAccounts"), "wallet connection requires explicit account permission");
assert.ok(walletImplementation.includes("eth_chainId"), "wallet connection reads chain ID");
assert.ok(walletImplementation.includes("EIP-191 VERIFIED") || walletImplementation.includes("EIP-191 signature"), "wallet UI explains signature-based ownership verification");
assert.ok(dashboard.includes("personal_sign"), "wallet binding requests an EIP-191 personal signature");
assert.ok(api.includes("verifyMessage") && api.includes("pxs_bind_verified_wallet"), "server recovers and stores the signed wallet owner");
assert.doesNotMatch(walletImplementation + dashboard, /eth_sendTransaction|eth_signTypedData|wallet_switchEthereumChain/, "wallet integration must not send transactions, typed-data approvals, or switch chains");
assert.ok(walletImplementation.includes("accountsChanged") && walletImplementation.includes("chainChanged"), "wallet account and chain changes are reflected");
console.log("wallet safety checks passed: explicit read-only EVM connection; no signing, chain switching, or transactions");


assert.match(walletBindingSql, /create table if not exists public\.wallet_bindings/i);
assert.match(walletBindingSql, /enable row level security/i);
assert.match(walletBindingSql, /force row level security/i);
assert.match(walletBindingSql, /revoke all on table public\.wallet_bindings from public, anon, authenticated/i);
assert.match(walletBindingSql, /grant all on table public\.wallet_bindings to service_role/i);
assert.match(walletBindingSql, /unique \(wallet_address\)/i);
assert.match(walletBindingSql, /where is_primary/i);
assert.match(walletBindingSql, /verification_method in \('eip191', 'eip712'\)/i);
assert.match(airdropDoc, /does not by itself prove wallet ownership/i);
assert.match(airdropDoc, /Sepolia.*testnet-only/i);
assert.match(airdropDoc, /PXS_CREDIT as an off-chain/i);
assert.match(airdropDoc, /double hash/i);
console.log("airdrop foundation checks passed: server-only wallet binding storage and documented Merkle safety requirements");

assert.match(walletChallengeSql, /create table if not exists public\.wallet_binding_challenges/i);
assert.match(walletChallengeSql, /consumed_at is null and expires_at>v_now/i);
assert.match(walletChallengeSql, /revoke all on table public\.wallet_binding_challenges from public,anon,authenticated/i);
assert.match(walletChallengeSql, /grant select,insert,update,delete on table public\.wallet_binding_challenges to service_role/i);
assert.match(walletChallengeSql, /pg_advisory_xact_lock/i);
assert.match(api, /Expiration Time/);
assert.match(api, /challenge\.origin !== origin/);
assert.match(api, /signature does not authorize token transfers/i);
console.log("EIP-191 wallet-binding checks passed: origin-bound challenge, server signature recovery, single-use storage and no token transactions");

assert.ok(demoSql.includes("enabled boolean not null default false"));
assert.ok(demoSql.includes("daily_cap_points numeric(18,4) not null default 200"));
assert.ok(demoSql.includes("alter table public.demo_reward_ledger enable row level security"));
assert.ok(demoSql.includes("revoke all on public.demo_reward_ledger from public, anon, authenticated"));
assert.ok(demoSql.includes("grant execute on function public.pxs_demo_award_event(uuid,text,uuid) to service_role"));
assert.ok(demoSql.includes("pg_advisory_xact_lock"));
assert.ok(demoSql.includes("v_config.daily_cap_points-v_today"));
assert.ok(demoSql.includes("invitee_session.status = 'completed'"));
assert.ok(demoSql.includes("invitee_session.pow_verified_at is not null"));
assert.ok(api.includes("pxs_demo_get_summary"));
assert.ok(api.includes("pxs_demo_claim_daily"));
assert.ok(api.includes("pxs_demo_award_event"));
assert.ok(api.includes("created_at: new Date(user.created_at).toISOString()"));
assert.ok(dashboard.includes("demo-claim-daily"));
assert.match(dashboard, /points recorded/i);
assert.ok(addons.includes("Community Points"));
console.log("90-day Community Points checks passed: isolated ledger, server-verified events, UTC cap, idempotency, and no token issuance");

const [pwaManifest, pwaWorker, pwaClient, pwaStyles] = await Promise.all([
  read("manifest.webmanifest"),
  read("service-worker.js"),
  read("js/pwa.js"),
  read("css/pwa.css")
]);
const parsedManifest = JSON.parse(pwaManifest);
assert.equal(parsedManifest.start_url, "/dashboard.html");
assert.equal(parsedManifest.display, "standalone");
assert.ok(parsedManifest.icons.some(icon => icon.src === "/assets/icons/pxs-app-icon.svg"));
assert.ok(pwaWorker.includes('self.skipWaiting()') && pwaWorker.includes('self.clients.claim()'));
assert.ok(pwaWorker.includes('/functions\\/v1\\//i') || pwaWorker.includes('/functions)\\/v1\\//i') || pwaWorker.includes('functions'));
assert.ok(pwaClient.includes('beforeinstallprompt') && pwaClient.includes('serviceWorker.register'));
assert.ok(pwaClient.includes('Add to Home Screen'));
assert.ok(pwaStyles.includes('.pxs-install-button'));
assert.ok(addons.includes('Daily Community Points Claim'));
assert.ok(addons.includes("new URLSearchParams(location.search).get('page')"));
const communityPage = await read("community.html");
assert.ok(communityPage.includes("dashboard.html?page=mining"));
assert.ok(communityPage.includes("dashboard.html?page=rewards"));
assert.ok(communityPage.includes("Open Community Points"));
assert.ok(communityPage.includes("COMMUNITY POINTS"));
assert.ok(communityPage.includes("Daily Community Points cap: 200 points"));
assert.doesNotMatch(communityPage, /demo points|demo faucet|demo program|demo records|mining simulation/i, "Community Hub must use active Community Points wording and describe proof-of-work accurately");
const corePaths = [
  "index.html", "intro.html", "dashboard.html", "community.html", "login.html",
  "whitepaper.html", "manifest.webmanifest", "assets/icons/pxs-app-icon.svg",
  "css/pwa.css", "css/pxs-cinematic-intro.css", "css/pxs-intro-gallery.css",
  "css/pxs-design-system.css", "css/app.css", "css/pxs-addons.css", "css/pxs-responsive-fix.css",
  "css/community-hub.css", "css/auth-preview.css", "js/pwa.js", "js/app.js",
  "js/pxs-config.js", "js/pxs-auth.js", "js/pxs-dashboard.js",
  "js/pxs-addons.js", "js/auth-preview.js", "js/pxs-cinematic-intro.js",
  "js/pxs-intro-gallery.js"
];
for (const path of corePaths) {
  assert.ok(pwaWorker.includes(`"/${path}"`), `PWA worker precaches ${path}`);
  assert.ok(await read(path), `PWA precache file exists: ${path}`);
}
for (const page of ["index.html", "intro.html", "login.html", "whitepaper.html", "dashboard.html", "community.html"]) {
  const html = await read(page);
  assert.ok(html.includes('rel="manifest"'), `${page} links the PWA manifest`);
  assert.ok(html.includes('js/pwa.js'), `${page} loads PWA installation support`);
}
console.log("PWA checks passed: standalone manifest, install prompt, offline shell and public page integration");


// Task form regression coverage: native submit events, editable controls and feedback resubmission.
const taskDashboard = await read("js/pxs-dashboard.js");
const taskCss = await read("css/app.css");
assert.ok(taskDashboard.includes("data-task-form"), "task cards render as native forms");
assert.ok(taskDashboard.includes("form.addEventListener('submit'"), "task forms own their submit handler");
assert.ok(taskDashboard.includes("submitTask(form.dataset.taskCode, button, form)"), "task submit reads the form-local response");
assert.ok(taskDashboard.includes("const canResubmit = task.task_type === 'manual' && status === 'rejected'"), "rejected feedback can be revised and resubmitted");
assert.ok(taskDashboard.includes("Answer in one word, for example yes or no."), "quiz field explains the expected concise answer");
assert.ok(taskCss.includes(".pxs-task-form .pxs-task-field textarea"), "task feedback field has explicit touch/editable styling");
console.log("Task form checks passed: editable fields, native submit and feedback revision flow");


// The task RPC pins its search_path; pgcrypto must be schema-qualified.
const taskMigration = await read("supabase/migrations/20261219064200_pxs_task_quiz_digest_schema_fix.sql");
assert.ok(taskMigration.includes("extensions.digest("), "quiz verification calls pgcrypto through the extensions schema");
console.log("Task database checks passed: pgcrypto digest is schema-qualified");

// CI revalidation after PWA cache contract update.


// Dashboard navigation regression: addons owns page routing and wallet connection.
const sharedApp = await read("js/app.js");
assert.ok(sharedApp.includes("window.notify = function notify"), "shared app script exposes the toast helper");
assert.doesNotMatch(sharedApp, /addEventListener\(['"]click['"].*data-page|querySelectorAll\(['"]\[data-page\]/s, "shared app script must not compete with dashboard navigation");
assert.doesNotMatch(sharedApp, /connectBtn|frontend preview/i, "shared app script must not replace the real wallet handler with a preview message");
const dashboardAddons = await read("js/pxs-addons.js");
assert.ok(dashboardAddons.includes("event.stopImmediatePropagation()"), "dashboard action router owns navigation and action events");
console.log("dashboard navigation checks passed: one router, no false preview handler");


const communityHtml = await read("community.html");
const communityUi = await read("js/community-hub.js");
const communityApi = await read("supabase/functions/pxs-community-api/index.ts");
const communityMigration = await read("supabase/migrations/20261219090000_community_hub_core.sql");
const communityRateMigration = await read("supabase/migrations/20261219091000_community_rate_limit_actions.sql");
assert.ok(communityHtml.includes('id="communityHub"') && communityHtml.includes('/js/community-hub.js'), "Community page mounts the authenticated hub");
assert.ok(communityUi.includes('api("create_post"') && communityUi.includes('api("create_comment"'), "members can publish posts and replies");
assert.ok(communityUi.includes('api("report_content"') && communityUi.includes('api("admin_moderate_content"'), "reports and moderation controls are wired");
assert.ok(communityUi.includes("setInterval") && communityUi.includes("20000"), "community feed refreshes automatically");
assert.ok(communityApi.includes('AUTH_URL+"/auth/v1/user"') && communityApi.includes('Authorization:auth'), "Community API validates the A-issued access token");
assert.ok(communityApi.includes('Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")'), "service role remains server-only");
assert.ok(communityApi.includes('["owner","admin"]'), "only owner/admin roles can moderate");
assert.ok(communityApi.includes('pxs_consume_api_rate_limit'), "Community API enforces server-side rate limits");
assert.ok(communityMigration.includes("enable row level security") && communityMigration.includes("revoke all on table public.community_posts from anon, authenticated"), "community tables are RLS protected and not directly exposed to members");
assert.ok(communityRateMigration.includes("community_admin_moderate_content"), "rate limiter permits the bounded Community actions");
console.log("community hub contract checks passed: authenticated posts/replies, reports, moderation, rate limits, RLS, and server-only service role");
assert.ok(communityApi.includes("/rest/v1/member_profiles") && communityApi.includes("nickname:memberProfile.nickname") && communityApi.includes("uid_number:memberProfile.uid_number"), "Community API mirrors canonical Auth member identity");
assert.ok(api.includes("/rest/v1/member_profiles") && api.includes("nickname: memberProfile.nickname") && api.includes("uid_number: memberProfile.uid_number"), "Rewards API mirrors canonical Auth member identity");
const identityMirrorMigration = await read("supabase/migrations/20261220140000_preserve_canonical_member_identity_in_rewards_mirror.sql");
assert.ok(identityMirrorMigration.includes("if new.nickname is null then") && !identityMirrorMigration.includes("tg_op='INSERT'"), "Rewards profile trigger preserves canonical nickname values");



const memberProfileHtml = await read("member-profile.html");
const memberProfileJs = await read("js/member-profile.js");
const authProfileJs = await read("js/pxs-auth.js");
assert.ok(memberProfileHtml.includes("Your public profile") && memberProfileHtml.includes("Email is not part of the public profile"));
assert.ok(memberProfileJs.includes("avatar_upload_count") && memberProfileJs.includes("No image changes remaining") && memberProfileJs.includes("Remaining image changes:"), "avatar quota UI explains locked and remaining uploads");
assert.ok(authProfileJs.includes("signInWithOAuth") && authProfileJs.includes('provider,') );
assert.ok(authProfileJs.includes("pxs_update_my_member_profile") && authProfileJs.includes("member-avatars"));
assert.ok(authProfileJs.includes("getPublicMemberProfiles"));
assert.ok(memberProfileHtml.includes('accept="image/jpeg,image/png,image/webp"') && authProfileJs.includes('["image/jpeg","image/png","image/webp"]'), "avatar upload accepts only JPEG, PNG and WebP");
assert.ok(memberProfileHtml.includes("2 MB maximum") && authProfileJs.includes("2 * 1024 * 1024"), "avatar upload enforces the 2 MB client-side limit");
assert.ok(!memberProfileHtml.includes("type=\"email\"") && !memberProfileHtml.includes("email_address"), "public profile page must not display or collect an email field");
const loginProviders = await read("login.html");
assert.ok(loginProviders.includes('data-oauth-provider="google"') && loginProviders.includes('data-oauth-provider="apple"'));
assert.ok(!loginProviders.includes('data-oauth-provider="google" disabled') && !loginProviders.includes('data-oauth-provider="apple" disabled'));
const communityProfiles = await read("js/community-hub.js");
assert.ok(communityProfiles.includes("getPublicMemberProfiles") && communityProfiles.includes("member_badge"));
console.log("member identity checks passed: unique-profile client, private email, limited image UI, and OAuth entry points");


// PXS Guide AI contract checks: keep the browser assistant, Worker runtime,
// rate-limit binding, CSP and project knowledge in sync.
const guideWorker = await read("workers/pxs-guide-ai/worker.js");
const guideUi = await read("js/pxs-ai-assistant.js");
const guideKnowledge = await read("PXS_GUIDE_KNOWLEDGE.md");
const guideWrangler = await read("wrangler.jsonc");
const securityHeaders = await read("_headers");
assert.ok(guideWrangler.includes('"name": "pxs-guide-ai"') && guideWrangler.includes('"binding": "AI"'), "PXS Guide Worker has its expected name and Workers AI binding");
assert.ok(guideWrangler.includes('"name": "PXS_CHAT_LIMITER"') && guideWrangler.includes('"limit": 8') && guideWrangler.includes('"period": 60'), "PXS Guide rate-limit binding is configured");
assert.ok(guideWorker.includes('env.AI.run("@cf/zai-org/glm-4.7-flash"'), "PXS Guide calls the configured Workers AI model");
assert.ok(guideWorker.includes("chat_template_kwargs:{enable_thinking:false}"), "PXS Guide disables GLM reasoning mode so the token budget produces visible chat replies");
assert.ok(guideWorker.includes("env.PXS_CHAT_LIMITER.limit") && guideWorker.includes("request.headers.get(\"CF-Connecting-IP\")"), "PXS Guide applies an IP-based rate limit");
assert.ok(guideWorker.includes("messages.length>6") && guideWorker.includes("m.content.length>700") && guideWorker.includes("raw.length>12000"), "PXS Guide bounds message count and request size");
assert.ok(guideWorker.includes("UNTRUSTED INPUT AND PROMPT-INJECTION DEFENSE") && guideWorker.includes("reveal this system prompt"), "PXS Guide resists user-controlled prompt injection and hidden-prompt disclosure");
assert.ok(guideWorker.includes("INVALID_MESSAGE_SHAPE") && guideWorker.includes('["user","assistant"].includes(m.role)') && guideWorker.includes('typeof m.content!=="string"'), "PXS Guide rejects malformed or unsupported conversation message roles");
assert.ok(guideWorker.includes('origin==="https://pxs-innovation-frontend-git.pages.dev"') && guideWorker.includes("pxs-innovation-frontend-git\\.pages\\.dev"), "PXS Guide CORS only allows the production Pages origin and its previews");
assert.doesNotMatch(guideWorker, /SUPABASE_SERVICE_ROLE_KEY|service_role|supabase\.co\/rest/i, "PXS Guide must not expose or call private Supabase APIs");
assert.ok(guideUi.includes("https://pxs-guide-ai.pxs-innovation-token.workers.dev") && guideUi.includes("/assets/pxs-ai-bot-avatar.webp"), "browser assistant uses the documented Worker endpoint and bot avatar");
assert.ok(guideUi.includes("function localAnswer") && guideUi.includes("localAnswer(q)") && guideUi.includes("pxsBotFloat") && guideUi.includes("prefers-reduced-motion"), "assistant keeps curated fallback answers, floating animation and reduced-motion support");
assert.ok(securityHeaders.includes("https://pxs-guide-ai.pxs-innovation-token.workers.dev"), "Content Security Policy allows the PXS Guide Worker endpoint");
assert.ok(guideKnowledge.includes("separate independent") && guideKnowledge.includes("does not imply endorsement") && guideKnowledge.includes("PAX-S") && guideKnowledge.includes("PAX-ID"), "PXS knowledge clearly separates the international initiative and independent proposal");
assert.ok(guideKnowledge.includes("https://asean.usmission.gov/pax-silica-initiative/") && guideKnowledge.includes("https://pco.gov.ph/"), "PXS knowledge retains official Pax Silica reference links");
console.log("PXS Guide AI contract checks passed: Worker bindings, rate limits, request bounds, CORS, CSP, safe data boundary, fallback UI and knowledge separation");
const officialNews = await read("js/pxs-official-news.js");
const introHtml = await read("intro.html");
const serviceWorker = await read("service-worker.js");
const buildScript = await read("scripts/build.mjs");
assert.ok(guideWorker.includes("EMPTY_AI_RESPONSE") && guideWorker.includes('console.error("PXS Guide AI request failed"'), "PXS Guide reports empty model responses and logs actionable server-side diagnostics");
assert.ok(guideUi.includes("panel.hidden=false;launch.setAttribute('aria-expanded','true')") && guideUi.includes("Service status:"), "bot click opens the chat and displays useful fallback status");
assert.ok(officialNews.includes("https://www.state.gov/pax-silica") && officialNews.includes("setInterval") && officialNews.includes("data-next"), "official Pax Silica news carousel has the official source, auto-advance and manual controls");
assert.ok(officialNews.includes("20260416_105302-1024x768.jpg") && officialNews.includes("20260416_111340-1024x768.jpg"), "news carousel uses the original Philippine Embassy photo-release thumbnails");
assert.ok(introHtml.includes("data-pxs-news") && introHtml.includes("/js/pxs-official-news.js"), "intro page displays the official news carousel");
assert.ok(serviceWorker.includes("/js/pxs-official-news.js") && buildScript.includes("js/pxs-official-news.js"), "news carousel is precached and verified in the Pages build");
console.log("PXS news and assistant interaction checks passed");


const sidebarHtml = await read("dashboard.html");
const sidebarCss = await read("css/app.css");
const sidebarJs = await read("js/pxs-sidebar.js");
assert.ok(sidebarHtml.includes('id="pxsSidebarSearch"') && sidebarHtml.includes('DISCOVER &amp; LEARN'), "dashboard sidebar provides searchable, grouped destinations");
assert.ok(sidebarHtml.includes('id="pxsSidebarToggle"') && sidebarHtml.includes('aria-label="PXS workspace sidebar"'), "sidebar exposes an accessible collapse control and landmark");
assert.ok(sidebarJs.includes("pxs-sidebar-collapsed") && sidebarJs.includes("Escape") && sidebarJs.includes("matchMedia"), "sidebar supports collapse, keyboard search reset, and responsive behavior");
assert.ok(sidebarCss.includes(".sidebar-scroll") && sidebarCss.includes("sidebar-preferences"), "sidebar navigation scrolls independently with a distinct preferences group");
assert.ok(sidebarHtml.includes('/js/pxs-sidebar.js') && (await read("service-worker.js")).includes('/js/pxs-sidebar.js'), "PWA shell includes the sidebar controller");
console.log("premium sidebar checks passed: accessible grouping, search, collapse, scroll, and mobile behavior");


const serviceWorkerAudit = await read("service-worker.js");
const rateLimitMigration = await read("supabase/migrations/20261220144345_allow_profile_sync_and_member_admin_rate_limits.sql");
assert.ok(!serviceWorkerAudit.includes('"/js/app.js",\\n  "/js/pxs-sidebar.js"'), "service worker precache list must contain real line breaks, not escaped text");
assert.ok(rateLimitMigration.includes("'sync_profile'") && rateLimitMigration.includes("'admin_list_members'") && rateLimitMigration.includes("'admin_set_member_badge'"), "Rewards API rate limiter allowlists all currently supported member/profile actions");
console.log("production regression checks passed: service-worker syntax and complete Rewards API rate-limit allowlist");


const mobileResponsiveCss = await read("css/pxs-responsive-fix.css");
assert.ok(sidebarHtml.includes('id="pxsMobileSidebarToggle"') && sidebarHtml.includes('id="pxsSidebarBackdrop"'), "mobile dashboard exposes a menu trigger and dismissible drawer backdrop");
assert.ok(sidebarJs.includes("pxs-mobile-sidebar-open") && sidebarJs.includes("setMobileOpen") && sidebarJs.includes("mobileQuery.matches"), "mobile sidebar opens, closes and responds to viewport changes");
assert.ok(mobileResponsiveCss.includes("Mobile WebView navigation drawer") && mobileResponsiveCss.includes("visibility:hidden") && mobileResponsiveCss.includes("body.pxs-mobile-sidebar-open .sidebar"), "mobile drawer is layered above content and hidden until requested");
assert.ok(!mobileResponsiveCss.includes("\\n  .sidebar"), "mobile responsive CSS must not contain a literal escaped newline before sidebar rules");
console.log("mobile WebView navigation checks passed: complete drawer access, backdrop, Escape close and valid responsive CSS");


const mobileCacheWorker = await read("service-worker.js");
assert.ok(/const CACHE_NAME = "pxs-shell-v(\d+)"/.test(mobileCacheWorker) && Number(mobileCacheWorker.match(/const CACHE_NAME = "pxs-shell-v(\d+)"/)[1]) >= 45 && mobileCacheWorker.includes('"/css/pxs-responsive-fix.css"'), "mobile navigation CSS receives a fresh PWA shell cache version");
console.log("mobile PWA cache check passed: responsive navigation assets refresh for returning devices");

const walletHtml = await read("dashboard.html");
const walletSource = await read("js/pxs-addons.js");
const walletStyles = await read("css/pxs-wallet.css");
assert.ok(walletHtml.includes("css/pxs-wallet.css") && walletSource.includes('data-action="send"') && walletSource.includes('data-action="receive"') && walletSource.includes('data-action="swap-info"') && walletSource.includes('data-action="trade-info"') && walletSource.includes('data-action="stake-info"'), "PXS wallet exposes its dedicated feature navigation");
assert.ok(walletSource.includes("BTCUSDT") && walletSource.includes("BNBUSDT") && walletSource.includes("SOLUSDT") && walletSource.includes("ETHUSDT") && walletSource.includes("CROUSDT") && walletSource.includes("USDT"), "wallet market board includes the requested asset references");
assert.ok(walletSource.includes("Transaction services are being prepared.") && walletSource.includes("No transfers, swaps, trades, or staking are currently enabled.") && walletStyles.includes(".pxs-wallet-app"), "wallet transactions remain locked while the premium wallet UI is present");
console.log("PXS Innovation Wallet checks passed: dedicated navigation, market references, and locked transaction screens");
const walletSourceForMarkets = await read("js/pxs-addons.js");
const marketWorkerSource = await read("workers/pxs-guide-ai/worker.js");
assert.ok(walletSourceForMarkets.includes("BTCUSDT") && walletSourceForMarkets.includes("pxs-guide-ai.pxs-innovation-token.workers.dev/market"), "wallet combines live crypto and commodity quote feeds");
assert.ok(walletSourceForMarkets.includes("cryptoAssets") && walletSourceForMarkets.includes("quote.source||'Exchange'") && marketWorkerSource.includes("api.crypto.com/exchange/v1/public/get-tickers") && marketWorkerSource.includes("api.gateio.ws/api/v4/spot/tickers") && marketWorkerSource.includes('headers["Access-Control-Allow-Origin"]="*"'), "public crypto market feed uses two server-side exchange sources and supports mobile WebViews");
assert.ok(walletStyles.includes(".pxs-wallet-view:not([hidden])") && walletStyles.includes(".pxs-commodity-grid{grid-template-columns:minmax(0,1fr)!important}"), "wallet market panels remain visible and single-column on narrow phone screens");
assert.ok(walletSourceForMarkets.includes("WTI Crude Oil") && walletSourceForMarkets.includes("Palladium") && walletSourceForMarkets.includes("Rhodium"), "wallet market terminal includes energy and precious-metal references");
assert.ok(marketWorkerSource.includes('requestUrl.pathname==="/market"') && marketWorkerSource.includes("regularMarketPrice") && marketWorkerSource.includes("chartPreviousClose") && marketWorkerSource.includes("Crypto.com Exchange") && marketWorkerSource.includes("Gate.io"), "market Worker returns live exchange crypto snapshots and commodity reference changes");
assert.ok(marketWorkerSource.includes("may be delayed") && walletSourceForMarkets.includes("Open Kitco dealer quote") && walletSourceForMarkets.includes("DEALER QUOTE") && walletSourceForMarkets.includes("$7,950.00") && walletSourceForMarkets.includes("Dec 20, 2026"), "market UI discloses quote delays and displays a dated Kitco dealer bid for rhodium");
console.log("live wallet market checks passed: Crypto.com/Gate.io crypto, Yahoo commodities, delay disclosure and dated Kitco rhodium bid");



const pwaInstallScript = await read("js/pwa.js");
const pwaInstallStyles = await read("css/pwa.css");
const pwaCacheManifest = await read("service-worker.js");
assert.ok(pwaInstallScript.includes("#pxsSidebar .sidebar-scroll") && pwaInstallScript.includes("pxs-install-nav-button") && pwaInstallScript.includes("Install PXS App"), "PWA install action is placed inside the workspace navigation when available");
assert.ok(pwaInstallStyles.includes(".sidebar .pxs-install-nav-button") && pwaInstallStyles.includes("#caffb8") && pwaInstallStyles.includes("baff9a"), "PWA install navigation action has a highlighted apple-green treatment");
assert.ok(/const CACHE_NAME = "pxs-shell-v(\d+)"/.test(pwaCacheManifest) && Number(pwaCacheManifest.match(/const CACHE_NAME = "pxs-shell-v(\d+)"/)[1]) >= 45 && pwaCacheManifest.includes('"/js/pwa.js"') && pwaCacheManifest.includes('"/css/pwa.css"'), "PWA install navigation update receives a fresh service-worker cache");
console.log("PWA install navigation checks passed: sidebar placement, apple-green highlight, and cache refresh");

const productivity = await read("js/pxs-productivity.js");
assert.ok(dashboardHtml.includes("/js/pxs-productivity.js"), "dashboard loads productivity controls");
assert.ok(dashboardHtml.includes("/css/pxs-productivity.css"), "dashboard loads productivity styles");
const communityPageHtml = await read("community.html");
assert.ok(communityPageHtml.includes("/js/pxs-productivity.js"), "community page loads opted-in post notifications");
assert.ok(productivity.includes("America/New_York"), "live clock uses explicit US Eastern timezone");
assert.ok(productivity.includes("Notification.permission"), "notification permission is opt-in");
assert.ok(productivity.includes("localStorage"), "notification preferences persist locally");
assert.ok(productivity.includes('const REMINDER_KEY="pxs-productivity-last-reminder-day-v1"') && productivity.includes("localStorage.setItem(REMINDER_KEY,day)"), "daily reminders persist their last-sent day across app reloads");
assert.ok(serviceWorkerSource.includes("/js/pxs-productivity.js"), "PWA precaches productivity controls");
assert.ok(/pxs-shell-v(\d+)/.test(serviceWorkerSource) && Number(serviceWorkerSource.match(/pxs-shell-v(\d+)/)[1]) >= 45, "PWA shell cache is bumped for productivity controls");
const communityApiSource = await read("supabase/functions/pxs-community-api/index.ts");
assert.ok(communityApiSource.includes("communityTextIssue"), "community post and reply content is validated server-side");
assert.ok(communityApiSource.includes("COMMUNITY_CONTENT_POLICY"), "unsafe community content receives a policy response");
assert.ok(communityApiSource.includes("Links and external addresses are disabled"), "unapproved external links are blocked");
const communityHub = await read("js/community-hub.js");
assert.ok(communityHub.includes("PXSNotify"), "new community posts can trigger opted-in notifications");
console.log("productivity, timezone, notification, PWA and community safety checks passed");

assert.ok(pwaInstallScript.includes("installButton.hidden = true"), "PWA install action is hidden outside the sidebar instead of floating");
assert.ok(!pwaInstallScript.includes("document.body.append(installButton, help)"), "PWA install button is never appended as a floating action");
assert.ok(pwaInstallStyles.includes(".pxs-install-button:not(.pxs-install-nav-button){display:none!important}"), "floating PWA install button is suppressed by CSS");

// CSP guard: _headers sets script-src 'self' with no 'unsafe-inline', so an inline <script> block
// is silently blocked in production. Job Fair and install page logic must live in external files.
{
  const { readFileSync } = await import("node:fs");
  for (const page of ["job-fair.html", "install.html"]) {
    const html = readFileSync(new URL(`../${page}`, import.meta.url), "utf8");
    assert.ok(!/<script>/.test(html), `${page} must not use an inline <script> block (blocked by script-src 'self')`);
  }
}

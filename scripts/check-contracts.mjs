import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const read = file => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const [config, addons, dashboard, api, referralSql, coreSql] = await Promise.all([
  read("js/pxs-config.js"),
  read("js/pxs-addons.js"),
  read("js/pxs-dashboard.js"),
  read("supabase/functions/pxs-rewards-api/index.ts"),
  read("supabase/migrations/202612170003_pxs_admin_referral_status_audit.sql"),
  read("supabase/migrations/202612160001_pxs_hybrid_participation.sql")
]);

// Browser configuration may contain publishable keys, never privileged secrets.
assert.match(config, /sb_publishable_/);
assert.doesNotMatch(config, /service_role|SUPABASE_SERVICE_ROLE_KEY|eyJ[A-Za-z0-9_-]{20,}\./i);

// Regression guard: qualification must be triggered by the explicit button click,
// not by a browser-native confirm dialog that can be suppressed in mobile/webviews.
const qualifyStart = addons.indexOf("case 'admin-qualify': {");
const rejectStart = addons.indexOf("case 'admin-reject': {", qualifyStart);
assert.ok(qualifyStart >= 0 && rejectStart > qualifyStart, "qualification click handler exists");
const qualifyHandler = addons.slice(qualifyStart, rejectStart);
assert.ok(qualifyHandler.includes("adminSetReferralStatus(id, 'qualified')"));
assert.ok(qualifyHandler.includes("actionEl.disabled = true"));
assert.ok(qualifyHandler.includes("Saving"));
const executableQualifyHandler = qualifyHandler.replace(/\\/\\/.*$/gm, "");
assert.doesNotMatch(executableQualifyHandler, /\\bconfirm\\s*\\(/, "qualification must not depend on native confirm()");

// Frontend calls the rewards service with the current A-issued user access token.
assert.ok(dashboard.includes("/functions/v1/pxs-rewards-api"));
assert.ok(dashboard.includes("Authorization"));
assert.ok(dashboard.includes("Bearer ${data.session.access_token}"));
assert.ok(dashboard.includes("admin_qualify_referral"));

// API must validate identity with A, rate-limit, and authorize admin actions in B.
assert.ok(api.includes("${AUTH_URL}/auth/v1/user"));
assert.ok(api.includes('db.rpc("pxs_consume_api_rate_limit"'));
assert.ok(api.includes('.from("admin_roles")'));
assert.ok(api.includes('["owner", "admin"].includes(roleRow.role)'));
assert.ok(api.includes('db.rpc("pxs_admin_set_referral_status"'));
assert.ok(api.includes("p_actor_id: user.id"));
assert.ok(api.includes("credits_issued: 0"));
assert.ok(api.includes("token_issued: false"));
assert.ok(api.includes("token_distribution_enabled: false"));

// Database status change is locked to registered referrals and audited atomically.
assert.ok(referralSql.includes("security invoker"));
assert.ok(referralSql.includes("v_ref.status <> 'registered'"));
assert.ok(referralSql.includes("insert into public.admin_audit_log"));
assert.ok(referralSql.includes("revoke all on function public.pxs_admin_set_referral_status"));
assert.ok(referralSql.includes("to service_role"));

// Reward policy is opt-in and zero-valued by default.
assert.match(coreSql, /enabled boolean not null default false/i);
assert.match(coreSql, /daily_base_credits numeric\([^)]*\) not null default 0/i);
assert.match(coreSql, /participation_credits_per_minute numeric\([^)]*\) not null default 0/i);
assert.match(coreSql, /referral_credits_per_qualified numeric\([^)]*\) not null default 0/i);

console.log("security contract checks passed: public config, referral UI, API auth, admin authorization, audit, and disabled rewards");

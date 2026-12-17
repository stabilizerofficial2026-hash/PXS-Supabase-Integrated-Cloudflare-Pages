# Legacy Participation Endpoints

> **DEPRECATED — DO NOT USE FOR NEW DEVELOPMENT**

The following Supabase A Edge Functions are retained temporarily for compatibility:

- `start-participation`
- `complete-participation`
- `cancel-participation`
- `claim-daily-base`

## Supported architecture

New frontend and application work must use the current `pxs-rewards-api` on Supabase B. Supabase A remains the canonical authentication provider. Do not add calls to the four legacy functions from the current frontend.

The repository contract test checks that the current frontend does not reference these legacy endpoint slugs. This is a regression guard, not proof that no external or older client uses them.

## Current operational status

The four functions were found ACTIVE with JWT verification enabled. Their handlers validate the Supabase user before invoking the corresponding database RPC. The database routines use server-side timestamps and verify session ownership where applicable. The privileged private-schema routines use `SECURITY DEFINER`; changes to their grants or definitions require a separate security review.

The observed rewards policy is disabled with zero rates. No reward-policy activation, credit award, token distribution, or endpoint deactivation is authorized by this deprecation notice.

A seven-day Edge Function log query returned no matching requests. Treat that as limited evidence only: logs may have retention, query-field, or coverage limitations, and it cannot rule out older clients or integrations.

## Retirement conditions

Do not disable or delete these functions or revoke their authenticated RPC grants until all of the following are checked:

1. Confirm no older PXS frontend/mobile builds call them.
2. Confirm no external scripts, scheduled jobs, or third-party integrations call them.
3. Review invocation logs over a sufficiently long observation window and verify log coverage.
4. Prepare a rollback plan and announce the retirement window if any clients may be affected.
5. Retire the Edge Functions and RPC grants in a reviewed migration, then verify the current rewards API still functions.

Until then, keep the legacy reward policy disabled and treat the endpoints as deprecated compatibility surfaces. The supported rewards API remains the sole path for new functionality.

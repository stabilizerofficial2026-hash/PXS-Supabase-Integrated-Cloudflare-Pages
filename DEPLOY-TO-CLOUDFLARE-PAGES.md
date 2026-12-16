# PXS deployment — Cloudflare Pages + Supabase only

## Current connected Supabase project

- Project ref: `erwampzcvcsmftfqjwyi`
- API URL: `https://erwampzcvcsmftfqjwyi.supabase.co`
- Frontend uses the public `sb_publishable_...` key only.
- Four Edge Functions have already been deployed and are ACTIVE with JWT verification enabled: `start-participation`, `complete-participation`, `cancel-participation`, `claim-daily-base`.
- Database reward policy remains disabled and all reward rates are zero.

## Termux / local verification

From the extracted project folder (`PXS-Original-Frontend`):

```bash
npm install
npm test
npm run build
```

The static website output is created in `dist/`. This project is plain HTML/CSS/JavaScript; there is no Vite or React build step and no separate Node server required for Cloudflare Pages.

## Cloudflare Pages settings

Connect the GitHub repository in Cloudflare Pages, then set:

- Root directory: `PXS-Original-Frontend` (or `.` if this folder is the repository root)
- Build command: `npm run build`
- Build output directory: `dist`
- Production branch: your chosen deployment branch

The `_headers` file is copied into `dist` for basic browser security headers.

## Supabase Auth URL settings

In Supabase → Authentication → URL Configuration:

1. Set Site URL to your deployed Cloudflare Pages URL.
2. Add the exact `login.html` URL to the Redirect URLs allow-list.
3. If using a custom domain, add its `login.html` URL too.
4. Configure email confirmation and SMTP before opening public registration.

## Edge Function CORS

The deployed functions allow Cloudflare `*.pages.dev` origins and local development origins. For a custom domain, set the Supabase Edge Function secret `PXS_ALLOWED_ORIGINS` to a comma-separated list of exact origins, for example:

```text
https://your-project.pages.dev,https://your-domain.example
```

Use origins only (scheme + host), not paths. Do not use `*`.

## First owner account

There are currently no Auth users and no owner role. Register your own account first. Then find your account UUID in Supabase → Authentication → Users and run this SQL once from the Supabase SQL Editor:

```sql
insert into public.admin_roles (user_id, role)
values ('YOUR_AUTH_USER_UUID', 'owner')
on conflict (user_id) do nothing;
```

Never expose owner/admin role assignment in the public frontend.

## Important boundaries

- `PXS_CREDIT` is an off-chain, non-transferable participation credit. It is not the ERC-20 PXS token.
- Participation sessions are server-timed records, not proof-of-work mining or blockchain consensus.
- No wallet connection, token transfer, token contract read, swap, real hashrate or on-chain distribution is implemented.
- Rewards are disabled. Do not activate them until rates, caps, eligibility, referral qualification, abuse controls and terms are approved.
- Never place a Supabase service-role/secret key, database password or wallet private key in frontend files or Cloudflare Pages variables exposed to browser code.
- The legacy v9 SQL migration in `supabase/migrations/` is retained for reference only. The connected Supabase project already has the newer secure schema; do not re-run that old migration.

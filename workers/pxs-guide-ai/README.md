# PXS Guide AI Worker

This folder contains the source for the production Cloudflare Worker `pxs-guide-ai`.

## Runtime

- Cloudflare Worker: `pxs-guide-ai`
- AI binding: `env.AI` (Cloudflare Workers AI)
- Model: `@cf/zai-org/glm-4.7-flash` (Cloudflare documents this model as available on Workers Free)
- Frontend endpoint: `https://pxs-guide-ai.pxs-innovation-token.workers.dev`
- Allowed browser origins: PXS Pages production and matching PXS Pages preview subdomains.
- Request method: POST JSON with up to 6 recent messages, 700 characters each and a 3,600-character total limit.
- Rate limiting: Cloudflare Rate Limiting binding allows approximately 8 requests per IP per 60 seconds per Cloudflare location. This is a best-effort abuse control, not a strict global quota.
- Free usage: Workers AI provides 10,000 Neurons per day at no charge; the Worker returns a friendly 429 when the daily allowance is exhausted. It does not upgrade the account or enable paid overages.
- Fallback: the website assistant includes curated local answers for common PXS questions when live inference is unavailable.
- The `workers.dev` endpoint is enabled for the configured frontend URL.
- The Worker keeps curated project facts and guardrails in its system prompt. It does not query private Supabase member records.

## Deployment safety

The production Worker already has its AI binding and runtime configuration. Updating source should preserve that configuration. Deploy the versioned `worker.js` through the Cloudflare Workers deployment process, retaining the `AI` binding and CORS allowlist. Do not paste secrets into this repository.

## Knowledge maintenance

When updating the assistant:
1. Update `PXS_GUIDE_KNOWLEDGE.md` as the canonical project knowledge base.
2. Keep official Pax Silica initiative facts separate from the independent PXS / PS-GDEN proposal.
3. Clearly label current app features, disabled/pre-launch features, proposals and unverified claims.
4. Update this Worker system prompt from the verified knowledge base.
5. Test representative questions about official initiative membership, PXS/PS-GDEN status, sectors, proposed instruments, reward policy and wallet limitations.
6. Re-check Cloudflare AI quotas and plan limits; never promise unlimited or permanently free inference.

The Philippines' participation in the international Pax Silica initiative does not imply endorsement or approval of PXS / PS-GDEN.

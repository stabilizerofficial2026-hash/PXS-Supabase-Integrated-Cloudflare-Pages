# PXS Merkle Airdrop — Architecture and Security Plan

## Status

This document describes a staged design. The current application does not yet run an airdrop, generate production snapshots, publish Merkle proofs, or submit claims.

The existing Supabase A/B architecture remains unchanged:
- Supabase A is canonical authentication and identity.
- Supabase B is the rewards and eligibility data service.
- Cloudflare Pages is the frontend.
- The browser must never receive a Supabase service-role key, token-owner private key, or deployment private key.

## Existing token and distributor work

The separate PXS token project previously recorded a Sepolia test setup:
- Chain ID: 11155111 (Ethereum Sepolia).
- Test token: 0x8C9c154579Ebec42f8974719383f639096BEE8b9.
- Distributor source: contracts/PXSMerkleDistributor.sol.
- Generator: scripts/generate-merkle.js.
- Test: test/PXSMerkleDistributor.test.js.
- Recorded deployment artifact: deployments/ethereumSepolia.json.

These files are not present in this frontend repository and must be reviewed in their source repository before changes. The Sepolia token address is testnet-only and must never be configured as mainnet.

The existing contract/generator design uses indexed allocation leaves with the OpenZeppelin StandardMerkleTree-style double hash:
keccak256(bytes.concat(keccak256(abi.encode(index, account, amount))))

Do not change this leaf encoding independently in the generator, proof API, or contract. All three must match exactly.

## Target architecture

1. Eligibility calculation (Supabase B, server-side only)
   - Derive eligibility from an explicitly approved snapshot policy.
   - Treat PXS_CREDIT as an off-chain accounting unit, not an ERC-20 balance.
   - Define the conversion formula, referral eligibility, exclusions, rounding, caps, cutoff time, and dispute process before calculating allocations.
   - Do not silently convert every credit into tokens or imply that credits are redeemable unless the owner approves those terms.

2. Wallet ownership binding
   - User authenticates with Supabase A.
   - Browser requests a one-time wallet challenge from pxs-rewards-api using the A-issued bearer token.
   - Challenge is bound to user ID, normalized EVM address, chain ID, allowed application origin, nonce, and short expiry.
   - User signs the challenge with the connected wallet.
   - The Edge Function verifies the signature and recovered address server-side.
   - The server atomically consumes the challenge and stores the verified wallet binding.
   - A wallet address can belong to only one PXS account. Multiple wallets per user may be supported, with one primary wallet.
   - Never trust a browser-supplied verified=true flag or an address alone.

3. Immutable snapshot
   - Freeze eligibility inputs at a documented UTC cutoff.
   - Generate a deterministic allocation file and Merkle tree using the exact contract leaf format.
   - Reject malformed/zero addresses, duplicate recipients, duplicate indices, non-positive amounts, unsafe numeric conversions, and unexpected chain/token settings.
   - Use integer token base units (BigInt), never JavaScript floating-point token amounts.
   - Record total allocation, recipient count, token decimals, chain ID, token address, distributor address, Merkle root, generator version, source-data hash, and snapshot timestamp.
   - Require independent recomputation and review before publication.
   - Once funded/published, never mutate a snapshot. Corrections require a new version/root and explicit governance procedure.

4. Proof API
   - Return only the caller's own allocation and proof after verifying the caller's authenticated identity and current verified wallet binding.
   - The proof must be generated from the frozen snapshot, not recomputed from live mutable reward balances.
   - Return no proof if the connected wallet does not match the snapshot recipient.
   - Include snapshot version, chain ID, token address and distributor address so the frontend can verify context.

5. On-chain claim
   - User submits the claim transaction from their own wallet and pays network gas.
   - Contract verifies Merkle proof and prevents duplicate claims.
   - Contract must enforce the funded allocation cap and safe ERC-20 transfer behavior.
   - Verify chain ID, token address, distributor address, Merkle root, allocation cap, contract source/compiler settings and contract funding before enabling the UI.
   - Do not deploy or fund mainnet from this integration task.

## Supabase B wallet binding foundation

Migration 202612170006_pxs_wallet_bindings.sql creates public.wallet_bindings.

Security properties:
- RLS enabled and forced.
- No anon or authenticated table privileges.
- Service-role access only; service role remains server-side.
- Normalized lowercase EVM address validation.
- Globally unique wallet address.
- Multiple wallets per user supported; only one primary wallet per user.
- Stores chain ID, verification method and verification timestamp.
- Does not store signatures or private keys.

Important: this table is only a storage foundation. It does not by itself prove wallet ownership. Do not insert rows until signed challenge issuance, signature verification and atomic challenge consumption are implemented in pxs-rewards-api.

## Additional controls required before production

- Rate-limit challenge creation and verification.
- Use cryptographically random, single-use, short-lived nonces.
- Bind signatures to the application domain/origin and chain ID.
- Prevent replay across accounts, origins, chains and challenges.
- Atomically consume each challenge before binding.
- Log binding, unbinding and primary-wallet changes in an audit log.
- Require re-verification before changing a bound wallet.
- Define whether a wallet can ever be released and what happens to a previously snapshotted allocation.
- Protect snapshot/proof storage from public write access.
- Do not let a client submit allocation amounts, Merkle roots, proofs, or eligibility decisions.
- Never place token-owner private keys in Supabase, Cloudflare, GitHub, or browser code.

## Known contract review points

The previously reviewed distributor design uses OpenZeppelin SafeERC20, MerkleProof and ReentrancyGuard, a claimed bitmap, a double-hashed indexed leaf, immutable token/root/allocation cap, and caller/account matching. Earlier review considered the core flow reasonable but did not constitute an independent audit or authorize deployment.

Before any mainnet use, independently inspect the actual source and test:
- generator/contract leaf compatibility;
- index uniqueness and proof correctness;
- unauthorized claims;
- invalid proofs;
- duplicate claims and replay;
- allocation cap and total funded amount;
- ERC-20 decimals and transfer behavior;
- token and distributor addresses;
- claim deadline and unclaimed-token policy;
- deployment and verification settings.

The absence of a recovery mechanism means unclaimed tokens may remain permanently locked. Decide and document this before deployment.

## Current operational restrictions

- Reward policy remains disabled and rates remain zero.
- No PXS_CREDIT is issued by this airdrop work.
- No PXS_TOKEN is distributed.
- No wallet transaction, token approval, contract deployment or funding is performed.
- No mainnet token or distributor address is configured.
- Sepolia is for testing only.


## 2026-12-18 — EIP-191 wallet ownership binding implemented

- Project B now issues one-time wallet challenges bound to the authenticated PXS user, normalized wallet address, chain ID, exact allowed browser origin, random nonce, issued time and five-minute expiry.
- The user signs the challenge with EIP-191 personal_sign. The rewards Edge Function recovers the signer server-side with ethers v6 and rejects mismatched wallet addresses.
- A service-role-only RPC atomically consumes the challenge, prevents replay, enforces one PXS account per wallet, sets the user's primary wallet and writes an audit record.
- Challenge and binding records remain inaccessible to anon/authenticated database roles; only the rewards API service role can read or write them.
- Frontend wallet linking now requires an explicit signature. It does not request a transaction, gas, token approval or transfer.
- This proves wallet control only. It does not create an allocation, publish a Merkle proof, confirm an airdrop, or establish a production token/distributor configuration.
- Rewards API version 12 is active. Wallet binding must still be exercised by the owner with a real wallet signature from the stable production origin.

### Still blocked for a production airdrop
- No verified mainnet token address or deployed Merkle distributor address is configured in this app.
- The previously documented Sepolia token is testnet-only and must not be used as a mainnet setting.
- The allocation policy, snapshot, Merkle root, funded amount, proof API and claim transaction path remain unconfigured.

-- PXS wallet binding foundation for the future Merkle airdrop.
-- This table stores only wallets whose ownership was verified by the trusted API.
-- No browser role may read or write wallet bindings directly.
-- Signature challenges and verification endpoints are a separate implementation step.

create table if not exists public.wallet_bindings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  wallet_address text not null,
  chain_id bigint not null check (chain_id > 0),
  verification_method text not null
    check (verification_method in ('eip191', 'eip712')),
  verified_at timestamptz not null,
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint wallet_bindings_address_format
    check (wallet_address ~ '^0x[0-9a-f]{40}$'),
  constraint wallet_bindings_address_normalized
    check (wallet_address = lower(wallet_address)),
  constraint wallet_bindings_unique_address unique (wallet_address)
);

-- A user may bind multiple wallets, but only one can be marked primary.
create unique index if not exists wallet_bindings_one_primary_per_user
  on public.wallet_bindings (user_id)
  where is_primary;

create index if not exists wallet_bindings_user_id_idx
  on public.wallet_bindings (user_id);

alter table public.wallet_bindings enable row level security;
alter table public.wallet_bindings force row level security;

revoke all on table public.wallet_bindings from public, anon, authenticated;
grant all on table public.wallet_bindings to service_role;

comment on table public.wallet_bindings is
  'Server-managed EVM wallet bindings. Rows may be inserted or changed only after cryptographic wallet ownership verification by pxs-rewards-api. Never accept browser-supplied ownership claims.';
comment on column public.wallet_bindings.wallet_address is
  'Normalized lowercase EVM address; unique globally to prevent one wallet being bound to multiple PXS accounts.';
comment on column public.wallet_bindings.chain_id is
  'EVM chain ID recorded at verification. Must be checked against the configured airdrop chain before snapshot inclusion.';
comment on column public.wallet_bindings.verification_method is
  'Wallet ownership proof method: EIP-191 personal_sign or EIP-712 typed data.';

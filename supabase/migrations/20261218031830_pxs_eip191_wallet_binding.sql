-- One-time EIP-191 wallet ownership challenges for the PXS rewards API.
create table if not exists public.wallet_binding_challenges (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 wallet_address text not null check (wallet_address ~ '^0x[0-9a-f]{40}$'),
 chain_id bigint not null check (chain_id > 0),
 origin text not null check (char_length(origin) between 8 and 300),
 nonce text not null unique check (nonce ~ '^[0-9a-f]{64}$'),
 message text not null check (char_length(message) between 80 and 2000),
 expires_at timestamptz not null,
 consumed_at timestamptz,
 created_at timestamptz not null default now(),
 constraint wallet_challenge_expiry_check check (expires_at > created_at)
);
create index if not exists wallet_binding_challenges_user_expiry_idx on public.wallet_binding_challenges(user_id,expires_at desc);
create index if not exists wallet_binding_challenges_expiry_idx on public.wallet_binding_challenges(expires_at) where consumed_at is null;
alter table public.wallet_binding_challenges enable row level security;
alter table public.wallet_binding_challenges force row level security;
revoke all on table public.wallet_binding_challenges from public,anon,authenticated;
grant select,insert,update,delete on table public.wallet_binding_challenges to service_role;

create or replace function public.pxs_bind_verified_wallet(
 p_challenge_id uuid,p_user_id uuid,p_wallet_address text,p_chain_id bigint,
 p_nonce text,p_origin text,p_verification_method text default 'eip191'
) returns table(binding_id uuid,wallet_address text,chain_id bigint,verified_at timestamptz,is_primary boolean)
language plpgsql set search_path=pg_catalog,public as $$
declare
 v_challenge public.wallet_binding_challenges%rowtype;
 v_existing public.wallet_bindings%rowtype;
 v_binding public.wallet_bindings%rowtype;
 v_now timestamptz:=now();
begin
 if p_user_id is null or p_challenge_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_wallet_address is null or p_wallet_address !~ '^0x[0-9a-f]{40}$' then raise exception 'Wallet address must be normalized lowercase EVM format' using errcode='22023'; end if;
 if p_chain_id is null or p_chain_id<=0 or p_verification_method<>'eip191' then raise exception 'Invalid wallet verification context' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('wallet:'||p_wallet_address,0));
 perform pg_advisory_xact_lock(hashtextextended('user:'||p_user_id::text,0));
 select * into v_challenge from public.wallet_binding_challenges
 where id=p_challenge_id and user_id=p_user_id and wallet_address=p_wallet_address
  and chain_id=p_chain_id and nonce=p_nonce and origin=p_origin
  and consumed_at is null and expires_at>v_now for update;
 if not found then raise exception 'Wallet challenge is invalid, expired, consumed, or belongs to another account' using errcode='55000'; end if;
 select * into v_existing from public.wallet_bindings where wallet_address=p_wallet_address;
 if found and v_existing.user_id<>p_user_id then raise exception 'This wallet is already linked to another PXS account' using errcode='23505'; end if;
 update public.wallet_binding_challenges set consumed_at=v_now where id=v_challenge.id;
 update public.wallet_bindings set is_primary=false,updated_at=v_now
 where user_id=p_user_id and is_primary=true and wallet_address<>p_wallet_address;
 insert into public.wallet_bindings(user_id,wallet_address,chain_id,verification_method,verified_at,is_primary)
 values(p_user_id,p_wallet_address,p_chain_id,p_verification_method,v_now,true)
 on conflict(wallet_address) do update set chain_id=excluded.chain_id,
  verification_method=excluded.verification_method,verified_at=excluded.verified_at,
  is_primary=true,updated_at=v_now
 where public.wallet_bindings.user_id=excluded.user_id
 returning * into v_binding;
 if v_binding.id is null then raise exception 'Wallet binding conflict' using errcode='23505'; end if;
 insert into public.admin_audit_log(actor_id,action,target_type,target_id,reason,old_values,new_values)
 values(p_user_id,'wallet_bound','wallet_binding',v_binding.id,'EIP-191 signature verified',
  case when v_existing.id is null then '{}'::jsonb else jsonb_build_object('wallet_address',v_existing.wallet_address,'chain_id',v_existing.chain_id) end,
  jsonb_build_object('wallet_address',v_binding.wallet_address,'chain_id',v_binding.chain_id,'verification_method','eip191'));
 return query select v_binding.id,v_binding.wallet_address,v_binding.chain_id,v_binding.verified_at,v_binding.is_primary;
end; $$;
revoke all on function public.pxs_bind_verified_wallet(uuid,uuid,text,bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.pxs_bind_verified_wallet(uuid,uuid,text,bigint,text,text,text) to service_role;

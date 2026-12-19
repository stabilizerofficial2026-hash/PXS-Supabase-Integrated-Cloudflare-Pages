-- Fix pgcrypto lookup in the proof-of-work completion function.
-- The proof-of-work completion function calls pgcrypto.digest().
-- Keep the SECURITY DEFINER function's search path explicit and include only
-- the protected extension schema where pgcrypto is installed.
alter function public.pxs_complete_pow_participation(uuid, uuid, bigint)
  set search_path to pg_catalog, public, extensions;

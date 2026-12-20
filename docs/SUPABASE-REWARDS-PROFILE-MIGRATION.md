# Rewards database public-profile sync migration

Applied to Supabase project `PXS-Rewards-Engine` (`marhvonpjcovnfhhvisk`).

- Added `nickname`, `country`, `uid_number`, `badge_name`, and `avatar_url` to `public.profiles`.
- Backfilled existing rows and created case-insensitive unique nickname and UID indexes.
- Added a trigger to generate safe unique profile nicknames and stable UID values when the existing Community API inserts or updates profiles using its legacy `id, display_name` payload.
- The authoritative nickname, country, UID, badge, and avatar are stored in the Auth project `Pxs-Users`; the rewards project remains a read/display mirror.
- Existing reward ledger, referrals, wallet bindings, and participation records were not changed.

# Owner member management

The dashboard's Owner Admin workspace includes a canonical member directory backed by Supabase Project A (`Pxs-Users`). Authorized owners/admins can search by nickname, PXS UID or country and set one of the approved member badges: Copper, Bronze, Silver, Gold or Diamond.

## Authorization

- The existing rewards API first validates the signed-in Project A access token and checks the actor's `admin_roles` row in Project B.
- The Project A badge RPC independently checks `member_admin_roles` using the caller's verified `auth.uid()`.
- The RPC is SECURITY INVOKER. Column-level UPDATE grants and RLS permit authorized admins to update only `member_profiles.badge_name`.
- Ordinary members cannot change their own badge.
- The audit trigger is SECURITY DEFINER but has EXECUTE revoked from browser roles; it writes an audit row atomically for each actual badge change.
- Every badge change requires a 5–500 character reason.

## Data boundaries

Project A remains canonical for member nickname, country, UID, badge and avatar. After a badge change, the rewards API updates only those identity columns in the existing Project B profile mirror; referral attribution and reward accounting are left untouched.

The member directory is read-only for identity details. It does not expose email addresses, wallet records, reward ledgers, or private authentication data.

## Operations

The directory is available from Dashboard → Owner admin. The admin page remains hidden until the rewards API confirms owner/admin access. The API applies per-user rate limits to directory reads and badge changes.

Badge changes are profile recognition only. They do not award Community Points, PXS_CREDIT or PXS_TOKEN.

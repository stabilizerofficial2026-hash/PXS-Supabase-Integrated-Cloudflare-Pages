-- Project B is accessed by browsers only through pxs-rewards-api.
-- The Edge Function uses service_role after verifying the Project A access token.
-- Remove redundant direct Data API table privileges from browser roles.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

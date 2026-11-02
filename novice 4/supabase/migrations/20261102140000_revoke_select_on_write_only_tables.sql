-- Defence in depth for the three write-only tables.
--
-- After the first migration these were already safe: RLS is on and there is
-- no SELECT policy, so anon reads return zero rows. But they still hold the
-- SELECT *privilege*, which means their safety depends on nobody ever adding
-- a permissive read policy. Supabase's own UI makes adding one a two-click
-- operation, and the anon key is printed in our page source.
--
-- Removing the privilege turns "no policy grants this" into "no policy can".
--
-- Safe because the client only ever writes, and writes with
-- `Prefer: return=minimal` (see website/src/config.ts and consent.ts, and
-- lib/services/platform/telemetry_service.dart). PostgREST only needs SELECT
-- on an insert when it has to return the inserted row, which none of these do.

revoke select on public.contact_messages from anon;
revoke select on public.web_events       from anon;
revoke select on public.product_sessions from anon;

-- Be explicit about what anon may still do, rather than relying on whatever
-- default grant happened to exist.
grant insert on public.contact_messages to anon;
grant insert on public.web_events       to anon;
grant insert on public.product_sessions to anon;

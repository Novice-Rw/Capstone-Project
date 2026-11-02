import type { OrgRole } from "./supabase"

/**
 * Where a person lands after signing in.
 *
 * Role lives in the database — platform_admins for cross-tenant staff,
 * memberships.role within an organisation — and is never chosen by the
 * person signing up. A sign-up form offering "trainer" or "superadmin" would
 * let anyone grant themselves access to every organisation's data, which is
 * why the role arrives on an invitation instead. This function is only about
 * which of the screens they are already entitled to should open first.
 */
export function defaultRouteFor(opts: {
  isPlatformAdmin: boolean
  role: OrgRole | null
}): string {
  if (opts.isPlatformAdmin) return "/admin"
  if (opts.role === "owner" || opts.role === "trainer") return "/team"
  return "/hub"
}

import { Link, NavLink, Navigate, useLocation } from "react-router-dom"
import type { ReactNode } from "react"
import { useAuth } from "../lib/auth"

/** Gate for every signed-in route. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { loading, user } = useAuth()
  const location = useLocation()
  if (loading) return <div className="app-loading">Loading…</div>
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/signin?next=${next}`} replace />
  }
  return <>{children}</>
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, workspaces, activeOrg, setActiveOrgId, isPlatformAdmin, signOut } = useAuth()
  const role = activeOrg?.role
  const { pathname } = useLocation()

  // /admin is cross-tenant: it lists every organisation. Showing one
  // organisation's name in the bar there says the console is scoped to it,
  // which is the opposite of what it does. The chip belongs only on the
  // screens that really are about one organisation.
  const orgScoped = pathname.startsWith("/hub") || pathname.startsWith("/team") || pathname.startsWith("/readiness")

  return (
    <div className="app-shell">
      <header className="app-bar">
        <Link to="/go" className="app-brand">
          NOVICE
        </Link>

        {orgScoped && workspaces.length > 1 && (
          <label className="org-chip">
            <span>Organisation</span>
            <select
              className="org-switch"
              value={activeOrg?.organisation.id ?? ""}
              onChange={(e) => setActiveOrgId(e.target.value)}
            >
              {workspaces.map((w) => (
                <option key={w.organisation.id} value={w.organisation.id}>
                  {w.organisation.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {orgScoped && workspaces.length === 1 && (
          <span className="org-chip">
            <span>Organisation</span>
            <span className="org-name">{workspaces[0].organisation.name}</span>
          </span>
        )}
        {!orgScoped && isPlatformAdmin && (
          <span className="org-chip org-chip--all">
            <span>Scope</span>
            <span className="org-name">All organisations</span>
          </span>
        )}

        <nav className="app-nav">
          {/* Training is for trainees. A trainer's own attempts would sit in
              the same evidence an employer reads about the people they
              assess, so staff do not get the tab and app_can_train refuses
              them regardless. */}
          {role === "trainee" && (
            <NavLink to="/hub" className={({ isActive }) => (isActive ? "is-active" : "")}>
              Training
            </NavLink>
          )}
          {(role === "owner" || role === "trainer") && !activeOrg?.organisation.is_demo && (
            <NavLink to="/team" className={({ isActive }) => (isActive ? "is-active" : "")}>
              Team
            </NavLink>
          )}
          {(role === "owner" || role === "trainer") && (
            <NavLink to="/readiness" className={({ isActive }) => (isActive ? "is-active" : "")}>
              Readiness
            </NavLink>
          )}
          {isPlatformAdmin && (
            <NavLink to="/admin" className={({ isActive }) => (isActive ? "is-active" : "")}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="app-bar__end">
          <span className="app-user">{user?.email ?? (user?.is_anonymous ? "Guest reviewer" : "")}</span>
          <button className="text-button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>

      <main className="app-main">{children}</main>

      <footer className="app-foot">
        Novice is a training and assessment aid, not a medical device.
      </footer>
    </div>
  )
}

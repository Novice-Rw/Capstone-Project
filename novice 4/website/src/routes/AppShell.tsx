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

  return (
    <div className="app-shell">
      <header className="app-bar">
        <Link to="/go" className="app-brand">
          NOVICE
        </Link>

        {workspaces.length > 1 && (
          <select
            className="org-switch"
            value={activeOrg?.organisation.id ?? ""}
            onChange={(e) => setActiveOrgId(e.target.value)}
            aria-label="Organisation"
          >
            {workspaces.map((w) => (
              <option key={w.organisation.id} value={w.organisation.id}>
                {w.organisation.name}
              </option>
            ))}
          </select>
        )}
        {workspaces.length === 1 && (
          <span className="org-name">{workspaces[0].organisation.name}</span>
        )}

        <nav className="app-nav">
          {/* Everyone can train, including staff — a trainer who cannot do
              the thing they assess is not a trainer. */}
          <NavLink to="/hub" className={({ isActive }) => (isActive ? "is-active" : "")}>
            Training
          </NavLink>
          {(role === "owner" || role === "trainer") && (
            <NavLink to="/team" className={({ isActive }) => (isActive ? "is-active" : "")}>
              Team
            </NavLink>
          )}
          {isPlatformAdmin && (
            <NavLink to="/admin" className={({ isActive }) => (isActive ? "is-active" : "")}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="app-bar__end">
          <span className="app-user">{user?.email}</span>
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

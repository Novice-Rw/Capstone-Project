import { Navigate } from "react-router-dom"
import { useAuth } from "../lib/auth"
import { defaultRouteFor } from "../lib/routes"

/**
 * Resolves "take me to my part of the product" once the role is known.
 * Anything that cannot know the role at link-time — a confirmation email, a
 * bookmark, a button in the shell — can point here instead of guessing /hub.
 */
export default function RoleLanding() {
  const { loading, isPlatformAdmin, activeOrg } = useAuth()
  if (loading) return <div className="app-loading">Loading…</div>
  return (
    <Navigate
      to={defaultRouteFor({ isPlatformAdmin, role: activeOrg?.role ?? null })}
      replace
    />
  )
}

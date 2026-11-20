import { useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import { AuthLayout } from "./SignIn"

/**
 * /try — a reviewer opens Novice without an invitation.
 *
 * A visitor who is not signed in gets an anonymous Supabase session (no email,
 * no password), then app_start_demo() gives that session its own sample
 * organisation. Nothing here can reach a real organisation: the sandbox is a
 * separate tenant, and row-level security treats the anonymous user like any
 * other signed-in user with exactly one membership.
 */
export default function DemoWorkspace() {
  const { loading, user, refresh, setActiveOrgId } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => {
    if (loading || started.current) return
    started.current = true
    ;(async () => {
      try {
        // The sandbox always runs as a fresh guest. A real account that is
        // signed in on this browser is signed out first, so a reviewer can
        // never land in a founder's, an admin's or a customer's workspace.
        if (user && !user.is_anonymous) {
          await supabase.auth.signOut()
        }
        if (!user || !user.is_anonymous) {
          const { error } = await supabase.auth.signInAnonymously()
          if (error) throw error
        }
        const { data, error } = await supabase.rpc("app_start_demo")
        if (error) throw error
        const res = data as { organisation_id?: string; error?: string }
        if (!res?.organisation_id) throw new Error(res?.error ?? "Could not open the sample workspace.")
        await refresh()
        setActiveOrgId(res.organisation_id)
        navigate("/readiness", { replace: true })
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    })()
  }, [loading])

  return (
    <AuthLayout step="01" label="Reviewer access">
      <h1 className="auth-title">
        Opening a sample<br />
        <em>workspace.</em>
      </h1>
      {!error ? (
        <p className="auth-lede">
          Creating an organisation filled with sample sites and staff, just for you. No sign-up and no
          invitation needed.
        </p>
      ) : (
        <>
          <p className="auth-lede">The sample workspace could not open: {error}</p>
          <p className="auth-alt">
            You can still <a href="/app/consent?course=cpr">try a CPR practice session</a> or{" "}
            <Link to="/">return to the site</Link>.
          </p>
        </>
      )}
    </AuthLayout>
  )
}

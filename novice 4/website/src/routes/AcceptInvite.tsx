import { useEffect, useState } from "react"
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import { AuthShell } from "./SignIn"

type Result =
  | { state: "working" }
  | { state: "ok"; organisationId: string; role: string }
  | { state: "failed"; reason: string }

/** Reasons app_accept_invitation() can return, in words a person can act on. */
const REASONS: Record<string, string> = {
  not_signed_in: "You need to be signed in to accept this invitation.",
  email_not_verified:
    "Confirm your email address first — open the link we sent you, then come back.",
  invalid_or_expired:
    "This invitation has already been used, or it has expired. Ask the organisation to send a new one.",
  wrong_account:
    "This invitation was sent to a different email address. Sign out and sign in with that address.",
}

export default function AcceptInvite() {
  const [params] = useSearchParams()
  const token = params.get("invite")
  const { user, loading, refresh, signOut } = useAuth()
  const [result, setResult] = useState<Result>({ state: "working" })
  const navigate = useNavigate()

  useEffect(() => {
    if (loading || !user || !token) return
    let cancelled = false

    ;(async () => {
      // The role comes from the stored invitation, never from this client —
      // see app_accept_invitation(). Nothing here can promote anyone.
      const { data, error } = await supabase.rpc("app_accept_invitation", {
        p_token: token,
      })
      if (cancelled) return

      if (error) {
        setResult({ state: "failed", reason: error.message })
        return
      }
      const payload = data as { ok: boolean; reason?: string; organisation_id?: string; role?: string }
      if (!payload?.ok) {
        setResult({ state: "failed", reason: payload?.reason ?? "unknown" })
        return
      }
      await refresh()
      setResult({
        state: "ok",
        organisationId: payload.organisation_id!,
        role: payload.role!,
      })
    })()

    return () => {
      cancelled = true
    }
  }, [loading, user, token, refresh])

  if (!token) return <Navigate to="/hub" replace />
  if (loading) return <AuthShell title="One moment…"><p className="auth-copy">Checking your invitation.</p></AuthShell>

  // Not signed in yet: send them to sign-up carrying the token, so they come
  // straight back here afterwards instead of losing the invitation.
  if (!user) {
    return <Navigate to={`/signin?invite=${encodeURIComponent(token)}`} replace />
  }

  if (result.state === "working") {
    return (
      <AuthShell title="Joining…">
        <p className="auth-copy">Accepting your invitation.</p>
      </AuthShell>
    )
  }

  if (result.state === "failed") {
    const message = REASONS[result.reason] ?? result.reason
    return (
      <AuthShell title="We could not accept that invitation">
        <p className="auth-error">{message}</p>
        {result.reason === "wrong_account" && (
          <button
            className="button button--light"
            onClick={async () => {
              await signOut()
              navigate(`/signin?invite=${encodeURIComponent(token)}`, { replace: true })
            }}
          >
            Sign in as someone else
          </button>
        )}
        <p className="auth-switch">
          <Link to="/hub">Go to your hub</Link>
        </p>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="You're in">
      <p className="auth-copy">
        Your account is now linked to this organisation as{" "}
        <strong>{result.role}</strong>.
      </p>
      <button className="button button--light" onClick={() => navigate("/hub", { replace: true })}>
        Continue
      </button>
    </AuthShell>
  )
}

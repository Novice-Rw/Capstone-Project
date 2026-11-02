import { useEffect, useRef, useState } from "react"
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import { AuthLayout } from "./SignIn"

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

  // Accepting is not idempotent: app_accept_invitation() looks for a row
  // with accepted_at still null, so a second call reports the invitation as
  // already used. refresh() is re-created on every AuthProvider render and
  // the effect calls it, so leaving it in the dependency array made the
  // effect re-fire, the RPC run twice, and a perfectly good invitation show
  // "already used". Attempt it once per token.
  const attempted = useRef<string | null>(null)

  useEffect(() => {
    if (loading || !user || !token) return
    if (attempted.current === token) return
    attempted.current = token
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
    // refresh is deliberately not a dependency — see attempted above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, token])

  if (!token) return <Navigate to="/hub" replace />
  if (loading) return <AuthLayout step="02" label="Invitation"><h1 className="auth-title">One <em>moment.</em></h1><p className="auth-lede">Checking your invitation.</p></AuthLayout>

  // Not signed in yet: send them to sign-up carrying the token, so they come
  // straight back here afterwards instead of losing the invitation.
  if (!user) {
    return <Navigate to={`/signin?invite=${encodeURIComponent(token)}`} replace />
  }

  if (result.state === "working") {
    return (
      <AuthLayout step="02" label="Invitation">
        <h1 className="auth-title">Joining<em>…</em></h1>
        <p className="auth-lede">Accepting your invitation.</p>
      </AuthLayout>
    )
  }

  if (result.state === "failed") {
    const message = REASONS[result.reason] ?? result.reason
    return (
      <AuthLayout step="02" label="Invitation">
        <h1 className="auth-title">
          That did not<br /><em>work.</em>
        </h1>
        <p className="auth-error">{message}</p>
        {result.reason === "wrong_account" && (
          <button
            className="button button--light auth-submit"
            onClick={async () => {
              await signOut()
              navigate(`/signin?invite=${encodeURIComponent(token)}`, { replace: true })
            }}
          >
            Sign in as someone else
          </button>
        )}
        <p className="auth-alt">
          <Link to="/hub">Go to your hub</Link>
        </p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout step="03" label="Done">
      <h1 className="auth-title">
        You're <em>in.</em>
      </h1>
      <p className="auth-lede">
        Your account is now linked to this organisation as{" "}
        <strong>{result.role}</strong>.
      </p>
      <button className="button button--light auth-submit" onClick={() => navigate("/hub", { replace: true })}>
        Continue <span aria-hidden="true">→</span>
      </button>
    </AuthLayout>
  )
}

import { useState, type FormEvent, type ReactNode } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import { defaultRouteFor } from "../lib/routes"

type Mode = "signin" | "signup"

export default function SignIn({ initialMode = "signin" }: { initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [fullName, setFullName] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { refresh } = useAuth()

  // An invitation token survives the round trip through sign-up so the
  // invitee lands back on /accept rather than an empty hub.
  const invite = params.get("invite")
  const nextParam = params.get("next")
  // Where to go when the caller did not say. Resolved after sign-in, once
  // the role is actually known — before that there is nothing to branch on.
  const explicitNext = invite
    ? `/accept?invite=${encodeURIComponent(invite)}`
    : nextParam && nextParam.startsWith("/")
      ? nextParam
      : null
  const next = explicitNext ?? "/hub"

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)

    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${location.origin}${next}`,
        },
      })
      setBusy(false)
      if (error) return setError(error.message)
      setSent(true)
      return
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setBusy(false)
      return setError(error.message)
    }
    const ctx = await refresh()
    setBusy(false)
    navigate(
      explicitNext ??
        defaultRouteFor({
          isPlatformAdmin: ctx.isPlatformAdmin,
          role: ctx.workspaces[0]?.role ?? null,
        }),
      { replace: true },
    )
  }

  if (sent) {
    return (
      <AuthLayout step="02" label="Confirm">
        <h1 className="auth-title">
          Check your<br />
          <em>email.</em>
        </h1>
        <p className="auth-lede">
          We sent a confirmation link to <strong>{email}</strong>. Open it to
          finish setting up your account.
        </p>
        <p className="auth-fine">
          You cannot record a session until that address is confirmed. An
          organisation is vouching for who you are, so the address has to be
          yours.
        </p>
        <p className="auth-alt">
          <Link to="/">Back to novice.africa</Link>
        </p>
      </AuthLayout>
    )
  }

  const signup = mode === "signup"

  return (
    <AuthLayout step="01" label={signup ? "Create account" : "Sign in"}>
      <h1 className="auth-title">
        {signup ? (
          <>
            Start<br />
            <em>training.</em>
          </>
        ) : (
          <>
            Welcome<br />
            <em>back.</em>
          </>
        )}
      </h1>

      {invite && (
        <p className="auth-invite">
          You have been invited to an organisation. Use the address the
          invitation was sent to.
        </p>
      )}

      <form className="auth-form" onSubmit={submit}>
        {signup && (
          <div className="auth-field">
            <label htmlFor="name">Full name</label>
            <input
              id="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
            />
          </div>
        )}
        <div className="auth-field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>
        <div className="auth-field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={8}
            required
          />
          {signup && <span className="auth-hint">At least 8 characters.</span>}
        </div>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        <button className="button button--light auth-submit" type="submit" disabled={busy}>
          {busy ? "Working…" : signup ? "Create account" : "Sign in"}
          <span aria-hidden="true">→</span>
        </button>
      </form>

      {/* Said here because it is the last point before an account exists, and
          an employer seeing your scores is not something to discover later.
          Consent is not the lawful basis, but notice is still owed. */}
      {signup && (
        <p className="auth-fine">
          Training you complete through an organisation is visible to that
          organisation's trainers, including your scores. Sessions stay
          attached to the organisation you trained with, and stay yours if you
          leave.
        </p>
      )}

      <p className="auth-alt">
        {signup ? "Already registered?" : "No account yet?"}{" "}
        <button type="button" className="auth-link" onClick={() => setMode(signup ? "signin" : "signup")}>
          {signup ? "Sign in" : "Create one"}
        </button>
      </p>
    </AuthLayout>
  )
}

/**
 * Split layout: the left panel carries the brand so the signed-in product
 * reads as the same company as the marketing site, and the right panel is
 * only the form. On a phone the panel collapses to a band — a full-bleed
 * photograph above the fold costs a slow connection a great deal and earns
 * nothing once someone has already decided to sign in.
 */
export function AuthLayout({
  step,
  label,
  children,
}: {
  step: string
  label: string
  children: ReactNode
}) {
  return (
    <div className="auth-split">
      <aside className="auth-aside">
        <Link to="/" className="auth-logo">
          <span className="brand-mark brand-mark--inverted" aria-hidden="true" />
          Novice
        </Link>

        <div className="auth-aside__body">
          <p className="auth-aside__eyebrow">First-aid capability institutions can verify</p>
          <p className="auth-aside__quote">
            Know who can respond <em>when it matters.</em>
          </p>
        </div>

        <p className="auth-aside__foot">
          <span>Rwanda / Africa</span>
          <span>A training aid, not a medical device</span>
        </p>
      </aside>

      <main className="auth-main">
        <div className="auth-main__inner">
          <p className="auth-step">
            <span>{step}</span> {label}
          </p>
          {children}
        </div>
      </main>
    </div>
  )
}

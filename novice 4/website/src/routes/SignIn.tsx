import { useState, type FormEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../lib/auth"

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
  const next = invite ? `/accept?invite=${encodeURIComponent(invite)}` : "/hub"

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
    setBusy(false)
    if (error) return setError(error.message)
    await refresh()
    navigate(next, { replace: true })
  }

  if (sent) {
    return (
      <AuthShell title="Check your email">
        <p className="auth-copy">
          We sent a confirmation link to <strong>{email}</strong>. Open it to
          finish setting up your account.
        </p>
        <p className="auth-copy auth-copy--muted">
          You cannot start a CPR session until your email is confirmed. That is
          deliberate: an organisation is vouching for who you are.
        </p>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={mode === "signin" ? "Sign in" : "Create your account"}>
      {invite && (
        <p className="auth-notice">
          You were invited to an organisation. {mode === "signin" ? "Sign in" : "Sign up"}{" "}
          with the address the invitation was sent to.
        </p>
      )}

      <form className="auth-form" onSubmit={submit}>
        {mode === "signup" && (
          <label>
            <span>Full name</span>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
            />
          </label>
        )}
        <label>
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <label>
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            minLength={8}
            required
          />
        </label>

        {error && <p className="auth-error">{error}</p>}

        <button className="button button--light" type="submit" disabled={busy}>
          {busy ? "Working…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>

      {/* Said here because this is the last point before an account exists,
          and an employer seeing your scores is not something to discover
          later. Consent is not the lawful basis — notice is still owed. */}
      {mode === "signup" && (
        <p className="auth-copy auth-copy--muted">
          Training you complete through an organisation is visible to that
          organisation's trainers, including your scores. Sessions stay attached
          to the organisation you trained with, and stay yours if you leave.
        </p>
      )}

      <p className="auth-switch">
        {mode === "signin" ? (
          <>
            No account?{" "}
            <button type="button" className="text-button" onClick={() => setMode("signup")}>
              Create one
            </button>
          </>
        ) : (
          <>
            Already registered?{" "}
            <button type="button" className="text-button" onClick={() => setMode("signin")}>
              Sign in
            </button>
          </>
        )}
      </p>
      <p className="auth-switch">
        <Link to="/">Back to novice.africa</Link>
      </p>
    </AuthShell>
  )
}

export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-brand">
          NOVICE
        </Link>
        <h1>{title}</h1>
        {children}
      </div>
      <p className="auth-foot">
        Novice is a training and assessment aid, not a medical device.
      </p>
    </div>
  )
}

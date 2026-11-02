import { useState, type FormEvent, type ReactNode } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import { defaultRouteFor } from "../lib/routes"

type Mode = "signin" | "signup"
type Channel = "email" | "phone"

/**
 * Rwanda dials +250, and people write their number half a dozen ways.
 * Supabase wants E.164 with no plus, so normalise before sending rather
 * than rejecting someone for typing 0788 like they always do.
 */
function toE164(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "").replace(/^\+/, "")
  if (!digits) return null
  if (digits.startsWith("250")) return digits
  if (digits.startsWith("0")) return "250" + digits.slice(1)
  if (digits.length === 9) return "250" + digits
  return digits
}

export default function SignIn({ initialMode = "signin" }: { initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [channel, setChannel] = useState<Channel>("email")
  const [phone, setPhone] = useState("")
  const [otp, setOtp] = useState("")
  const [otpSent, setOtpSent] = useState(false)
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

  async function submitPhone(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)

    const e164 = toE164(phone)
    if (!e164) {
      setBusy(false)
      return setError("Enter your phone number.")
    }

    if (!otpSent) {
      // One flow for both modes: an SMS code either finds the account or
      // creates it. There is no password to invent, which on a phone is the
      // difference between signing up and giving up.
      const { error } = await supabase.auth.signInWithOtp({
        phone: e164,
        options: { shouldCreateUser: true, data: { full_name: fullName } },
      })
      setBusy(false)
      if (error) return setError(error.message)
      setOtpSent(true)
      return
    }

    const { error } = await supabase.auth.verifyOtp({
      phone: e164,
      token: otp.trim(),
      type: "sms",
    })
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

      <div className="channel-switch" role="tablist" aria-label="Sign-in method">
        {(["email", "phone"] as Channel[]).map((c) => (
          <button
            key={c}
            role="tab"
            type="button"
            aria-selected={channel === c}
            className={channel === c ? "channel-switch__tab is-active" : "channel-switch__tab"}
            onClick={() => {
              setChannel(c)
              setError(null)
              setOtpSent(false)
            }}
          >
            {c === "email" ? "Email" : "Phone"}
          </button>
        ))}
      </div>

      {channel === "phone" ? (
        <form className="auth-form" onSubmit={submitPhone}>
          {signup && !otpSent && (
            <div className="auth-field">
              <label htmlFor="p-name">Full name</label>
              <input id="p-name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
            </div>
          )}
          <div className="auth-field">
            <label htmlFor="p-phone">Phone number</label>
            <input
              id="p-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0788 123 456"
              autoComplete="tel"
              disabled={otpSent}
              required
            />
            <span className="auth-hint">Rwandan numbers assume +250.</span>
          </div>

          {otpSent && (
            <div className="auth-field">
              <label htmlFor="p-otp">Code we texted you</label>
              <input
                id="p-otp"
                inputMode="numeric"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                autoComplete="one-time-code"
                required
              />
              <span className="auth-hint">
                Not arrived?{" "}
                <button type="button" className="auth-link" onClick={() => { setOtpSent(false); setOtp("") }}>
                  Send again
                </button>
              </span>
            </div>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button className="button button--light auth-submit" type="submit" disabled={busy}>
            {busy ? "Working…" : otpSent ? "Confirm code" : "Text me a code"}
            <span aria-hidden="true">→</span>
          </button>
        </form>
      ) : (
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
      )}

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

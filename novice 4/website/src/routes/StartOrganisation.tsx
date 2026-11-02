import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import { AuthLayout } from "./SignIn"

/**
 * Where "Partner with Novice" lands.
 *
 * An organisation is created immediately but starts unverified and on a
 * trial, so nothing is sold before anyone has seen the product work. Novice
 * verifies it, the owner picks a plan, and only then can courses be
 * released — which is the gate app_org_entitled already enforces.
 */
export default function StartOrganisation() {
  const { user, loading, refresh, workspaces } = useAuth()
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)

    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)
    const { error } = await supabase.from("organisations").insert({
      name: name.trim(),
      slug: slug || null,
      status: "pending",
      plan: "trial",
      // A month is long enough to run real sessions with real people, which
      // is the only way anyone can tell whether this works for them.
      trial_ends_at: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    })
    setBusy(false)
    if (error) return setError(error.message)
    await refresh()
    navigate("/team", { replace: true })
  }

  if (loading) return <AuthLayout step="01" label="Organisation"><p className="auth-lede">Loading…</p></AuthLayout>

  // No account yet: sign up first, then come straight back here.
  if (!user) {
    return (
      <AuthLayout step="01" label="Partner with Novice">
        <h1 className="auth-title">
          Bring Novice to<br /><em>your people.</em>
        </h1>
        <p className="auth-lede">
          Create an account, then name your organisation. You get 30 days to
          run real sessions with real trainees before choosing a plan.
        </p>
        <WhatsIncluded />
        <Link className="button button--light auth-submit" to="/signup?next=/start-organisation">
          Create an account <span aria-hidden="true">→</span>
        </Link>
        <p className="auth-alt">
          Already registered?{" "}
          <Link to="/signin?next=/start-organisation">Sign in</Link>
        </p>
      </AuthLayout>
    )
  }

  if (workspaces.length > 0) {
    return (
      <AuthLayout step="01" label="Organisation">
        <h1 className="auth-title">You already belong to<br /><em>an organisation.</em></h1>
        <p className="auth-lede">
          {workspaces.map((w) => w.organisation.name).join(", ")}. If you need
          a second one, email us and we will set it up with you.
        </p>
        <Link className="button button--light auth-submit" to="/go">
          Go to your dashboard <span aria-hidden="true">→</span>
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout step="02" label="Partner with Novice">
      <h1 className="auth-title">Name your<br /><em>organisation.</em></h1>
      <p className="auth-lede">
        You become its owner. Novice verifies it before your people can
        train — usually a day or two.
      </p>

      <WhatsIncluded />

      <form className="auth-form" onSubmit={submit}>
        <div className="auth-field">
          <label htmlFor="org-name">Organisation name</label>
          <input id="org-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="button button--light auth-submit" type="submit" disabled={busy}>
          {busy ? "Working…" : "Create and start the trial"}
          <span aria-hidden="true">→</span>
        </button>
      </form>

      <p className="auth-fine">
        No card now. At the end of the trial you choose a plan; until then
        everything works except releasing courses beyond the trial window.
      </p>
    </AuthLayout>
  )
}

/** Said before anyone commits, not after. */
function WhatsIncluded() {
  return (
    <ul className="included">
      <li>Unlimited trainees, invited by you</li>
      <li>CPR today; further techniques as they are released</li>
      <li>Scores, competence expiry and a downloadable report</li>
      <li>Records stay attached to your organisation if someone leaves</li>
      <li>30-day trial, no card</li>
    </ul>
  )
}

import { useCallback, useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { supabase, type Course, type OrgRole } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import AppShell from "./AppShell"
import OrgCourses from "./OrgCourses"
import OrgInsights from "./OrgInsights"
import Billing from "./Billing"

type Member = {
  user_id: string
  role: OrgRole
  status: string
  joined_at: string
  profiles: { full_name: string | null; email: string | null } | null
}

type Competence = {
  user_id: string
  course_id: string
  score: number | null
  assessed_at: string
  expires_at: string
  is_current: boolean
}

type Invite = {
  id: string
  email: string
  role: OrgRole
  created_at: string
  expires_at: string
  accepted_at: string | null
}

const DAY = 86_400_000

/** Rejects rather than hanging for ever if a call never settles. */
function withTimeout<T>(p: PromiseLike<T>, ms: number): Promise<T> {
  return Promise.race([
    p as Promise<T>,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Timed out waiting for the mail service.")), ms),
    ),
  ])
}

export default function TeamDashboard() {
  const { activeOrg } = useAuth()
  const org = activeOrg?.organisation
  const canManage = activeOrg?.role === "owner" || activeOrg?.role === "trainer"

  const [members, setMembers] = useState<Member[]>([])
  const [competence, setCompetence] = useState<Competence[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [invites, setInvites] = useState<Invite[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!org) return
    setLoading(true)
    const [m, c, oc, inv] = await Promise.all([
      supabase
        .from("memberships")
        .select("user_id, role, status, joined_at, profiles(full_name, email)")
        .eq("organisation_id", org.id)
        .eq("status", "active"),
      supabase.from("current_competence").select("*").eq("organisation_id", org.id),
      supabase.from("organisation_courses").select("course_id, courses(*)").eq("organisation_id", org.id),
      supabase
        .from("invitations")
        .select("id, email, role, created_at, expires_at, accepted_at")
        .eq("organisation_id", org.id)
        .is("accepted_at", null)
        .order("created_at", { ascending: false }),
    ])
    setMembers((m.data ?? []) as unknown as Member[])
    setCompetence((c.data ?? []) as Competence[])
    setCourses(
      ((oc.data ?? []) as unknown as { courses: Course | null }[])
        .map((r) => r.courses)
        .filter((x): x is Course => Boolean(x)),
    )
    setInvites((inv.data ?? []) as Invite[])
    setLoading(false)
  }, [org?.id])

  useEffect(() => {
    void load()
  }, [load])

  const trainees = members.filter((m) => m.role === "trainee")
  const trainers = members.filter((m) => m.role === "trainer")
  // Owners are not part of a trainer's roster, and the database no longer
  // returns them to one. Kept separate here too rather than listed together
  // with trainers: they are a different thing, not a senior version.
  const owners = members.filter((m) => m.role === "owner")
  const isOwner = activeOrg?.role === "owner"

  const currentFor = (userId: string, courseId: string) =>
    competence.find((c) => c.user_id === userId && c.course_id === courseId)

  const expiringSoon = competence.filter(
    (c) => c.is_current && new Date(c.expires_at).getTime() - Date.now() < 30 * DAY,
  )
  const lapsed = competence.filter((c) => !c.is_current)
  const neverTrained = trainees.filter(
    (m) => !competence.some((c) => c.user_id === m.user_id),
  )

  // Sample workspaces are about readiness; billing, seats and invitations
  // belong to real customers only.
  if (org?.is_demo) return <Navigate to="/readiness" replace />

  if (!org) {
    return (
      <AppShell>
        <h1 className="ap-title">No organisation</h1>
        <p className="ap-lede">
          This view belongs to an organisation and you are not a member of one.
        </p>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <header className="ap-head">
        <div>
          <p className="ap-eyebrow">{org.name}</p>
          <h1 className="ap-title">
            Who can <em>respond.</em>
          </h1>
        </div>
        <OrgState org={org} />
      </header>

      <div className="stat-row">
        <Stat label="Trainees" value={trainees.length} />
        <Stat label="Current" value={competence.filter((c) => c.is_current).length} />
        <Stat label="Expiring in 30 days" value={expiringSoon.length} tone={expiringSoon.length ? "warn" : undefined} />
        <Stat label="Lapsed" value={lapsed.length} tone={lapsed.length ? "warn" : undefined} />
        <Stat label="Never trained" value={neverTrained.length} tone={neverTrained.length ? "warn" : undefined} />
      </div>

      <OrgCourses org={org} canManage={canManage} onChange={load} />

      {isOwner && <Billing org={org} />}

      <OrgInsights orgId={org.id} orgName={org.name} />

      {canManage && <InviteForm orgId={org.id} inviterRole={activeOrg!.role} onDone={load} />}

      <section className="ap-section">
        <h2 className="ap-h2">Trainees</h2>
        {loading && <p className="ap-muted">Loading…</p>}
        {!loading && trainees.length === 0 && (
          <p className="ap-muted">Nobody has accepted an invitation yet.</p>
        )}
        {trainees.length > 0 && (
          <div className="table-wrap">
            <table className="ap-table">
              <thead>
                <tr>
                  <th>Name</th>
                  {courses.map((c) => (
                    <th key={c.id}>{c.name}</th>
                  ))}
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {trainees.map((m) => (
                  <tr key={m.user_id}>
                    <td><PersonName profile={m.profiles} /></td>
                    {courses.map((c) => (
                      <td key={c.id}>
                        <CompetenceCell record={currentFor(m.user_id, c.id)} />
                      </td>
                    ))}
                    <td className="ap-muted">{new Date(m.joined_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {invites.length > 0 && (
        <section className="ap-section">
          <h2 className="ap-h2">Invitations outstanding</h2>
          <div className="table-wrap">
            <table className="ap-table">
              <thead>
                <tr><th>Email</th><th>Role</th><th>Sent</th><th>Expires</th></tr>
              </thead>
              <tbody>
                {invites.map((i) => {
                  const dead = new Date(i.expires_at).getTime() < Date.now()
                  return (
                    <tr key={i.id}>
                      <td>{i.email}</td>
                      <td>{i.role}</td>
                      <td className="ap-muted">{new Date(i.created_at).toLocaleDateString()}</td>
                      <td>
                        <span className={dead ? "pill pill--warn" : "pill"}>
                          {dead ? "Expired" : new Date(i.expires_at).toLocaleDateString()}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="ap-section">
        <h2 className="ap-h2">Trainers</h2>
        {trainers.length === 0 ? (
          <p className="ap-muted">No trainers yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="ap-table">
              <thead><tr><th>Name</th><th>Joined</th></tr></thead>
              <tbody>
                {trainers.map((m) => (
                  <tr key={m.user_id}>
                    <td><PersonName profile={m.profiles} /></td>
                    <td className="ap-muted">{new Date(m.joined_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {isOwner && owners.length > 0 && (
        <section className="ap-section">
          <h2 className="ap-h2">Owners</h2>
          <p className="ap-muted">
            Owners can invite trainers and other owners. Trainers cannot, and
            do not see this list.
          </p>
          <div className="table-wrap">
            <table className="ap-table">
              <thead><tr><th>Name</th><th>Joined</th></tr></thead>
              <tbody>
                {owners.map((m) => (
                  <tr key={m.user_id}>
                    <td><PersonName profile={m.profiles} /></td>
                    <td className="ap-muted">{new Date(m.joined_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </AppShell>
  )
}

/** A name if we have one, otherwise the address they were invited by. */
function PersonName({ profile }: { profile: Member["profiles"] }) {
  if (profile?.full_name) return <>{profile.full_name}</>
  if (profile?.email) return <span className="ap-sub" style={{ marginTop: 0 }}>{profile.email}</span>
  return <span className="ap-muted">Unknown</span>
}

function CompetenceCell({ record }: { record?: Competence }) {
  if (!record) return <span className="ap-muted">—</span>
  const days = Math.ceil((new Date(record.expires_at).getTime() - Date.now()) / DAY)
  if (!record.is_current) return <span className="pill pill--warn">Lapsed</span>
  return (
    <span className={days < 30 ? "pill pill--warn" : "pill pill--ok"}>
      {record.score != null ? `${record.score}%` : "Passed"} · {days}d
    </span>
  )
}

function OrgState({ org }: { org: { status: string; verified_at: string | null; plan: string; trial_ends_at: string | null } }) {
  const trialDays =
    org.plan === "trial" && org.trial_ends_at
      ? Math.ceil((new Date(org.trial_ends_at).getTime() - Date.now()) / DAY)
      : null
  return (
    <div className="ap-state">
      <span className={org.verified_at ? "pill pill--ok" : "pill pill--warn"}>
        {org.verified_at ? "Verified" : "Awaiting verification"}
      </span>
      <span className="pill">{org.plan}</span>
      {trialDays !== null && (
        <span className={trialDays > 7 ? "pill" : "pill pill--warn"}>
          {trialDays > 0 ? `${trialDays} days left` : "Trial ended"}
        </span>
      )}
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "warn" }) {
  return (
    <div className={tone === "warn" && value > 0 ? "stat stat--warn" : "stat"}>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  )
}

/**
 * Creates the invitation row and shows the link. No email is sent from the
 * browser — that needs a server — so the link is copied and sent by whatever
 * the organisation already uses. The token is random and matched server-side
 * against the invitee's own address, so a copied link is useless to anyone
 * it was not addressed to.
 */
function InviteForm({
  orgId,
  inviterRole,
  onDone,
}: {
  orgId: string
  inviterRole: OrgRole
  onDone: () => void
}) {
  // Mirrors app_can_invite_role(). The database is the boundary — this only
  // avoids offering a choice that would be rejected.
  const allowed: OrgRole[] = inviterRole === "owner" ? ["trainee", "trainer", "owner"] : ["trainee"]
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<OrgRole>("trainee")
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState<string | null>(null)
  const [mail, setMail] = useState<"idle" | "sending" | "sent" | "failed">("idle")
  const [mailNote, setMailNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setMail("idle")
    setMailNote(null)
    setLink(null)

    const address = email.trim().toLowerCase()
    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "")
    const acceptUrl = `${location.origin}/accept?invite=${token}`

    // Step one: the invitation itself. Once this row exists the invitation is
    // real and the link works, so the form stops being busy here rather than
    // waiting on the email. The first version awaited the mail call inside
    // the same try-less block, so when that call never settled the button sat
    // on "Working…" for ever and never revealed that the invitation had in
    // fact been created.
    try {
      const { error } = await supabase.from("invitations").insert({
        organisation_id: orgId,
        email: address,
        role,
        token,
      })
      if (error) {
        setBusy(false)
        return setError(error.message)
      }
    } catch (err) {
      setBusy(false)
      return setError(err instanceof Error ? err.message : String(err))
    }

    setBusy(false)
    setLink(acceptUrl)
    setEmail("")
    onDone()

    // Step two: try to mail it. Separate state, because a mail failure does
    // not undo the invitation — it just means sending it is now a manual job.
    setMail("sending")
    try {
      const { error: mailError } = await withTimeout(
        supabase.auth.signInWithOtp({
          email: address,
          options: { emailRedirectTo: acceptUrl, shouldCreateUser: true },
        }),
        15_000,
      )
      if (mailError) {
        setMail("failed")
        setMailNote(mailError.message)
      } else {
        setMail("sent")
      }
    } catch (err) {
      setMail("failed")
      setMailNote(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <section className="ap-section">
      <h2 className="ap-h2">Invite someone</h2>
      <form className="invite-form" onSubmit={submit}>
        <div className="auth-field">
          <label htmlFor="inv-email">Email</label>
          <input
            id="inv-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="auth-field">
          <label htmlFor="inv-role">Role</label>
          {allowed.length === 1 ? (
            <input id="inv-role" value="Trainee" readOnly aria-readonly="true" />
          ) : (
            <select id="inv-role" value={role} onChange={(e) => setRole(e.target.value as OrgRole)}>
              {allowed.map((r) => (
                <option key={r} value={r}>
                  {r[0].toUpperCase() + r.slice(1)}
                </option>
              ))}
            </select>
          )}
        </div>
        <button className="button button--light" type="submit" disabled={busy}>
          {busy ? "Working…" : "Create invitation"}
        </button>
      </form>
      {error && <p className="auth-error">{error}</p>}
      {link && (
        <div className="invite-link">
          <p className="ap-muted">
            {mail === "sending" && "Invitation created. Sending the email…"}
            {mail === "sent" && "Invitation created and emailed. The link below is the same one, in case the message does not arrive."}
            {mail === "failed" && "Invitation created, but the email did not send — pass this link on yourself."}
            {mail === "idle" && "Invitation created."}{" "}
            It expires in 14 days and only works for the address it was
            issued to.
          </p>
          {mail === "failed" && mailNote && (
            <p className="auth-error">
              {mailNote}
              {/* Nearly always the built-in SMTP allowance, which is a few
                  messages an hour and not meant for production use. */}
            </p>
          )}
          <code>{link}</code>
          <button className="auth-link" onClick={() => navigator.clipboard?.writeText(link)}>
            Copy
          </button>
        </div>
      )}
    </section>
  )
}

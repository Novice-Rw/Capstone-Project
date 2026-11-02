import { useCallback, useEffect, useState } from "react"
import { supabase, type Course, type OrgRole } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import AppShell from "./AppShell"

type Member = {
  user_id: string
  role: OrgRole
  status: string
  joined_at: string
  profiles: { full_name: string | null } | null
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
        .select("user_id, role, status, joined_at, profiles(full_name)")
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
  const staff = members.filter((m) => m.role !== "trainee")

  const currentFor = (userId: string, courseId: string) =>
    competence.find((c) => c.user_id === userId && c.course_id === courseId)

  const expiringSoon = competence.filter(
    (c) => c.is_current && new Date(c.expires_at).getTime() - Date.now() < 30 * DAY,
  )
  const lapsed = competence.filter((c) => !c.is_current)
  const neverTrained = trainees.filter(
    (m) => !competence.some((c) => c.user_id === m.user_id),
  )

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

      {canManage && <InviteForm orgId={org.id} onDone={load} />}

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
                    <td>{m.profiles?.full_name || <span className="ap-muted">Unnamed</span>}</td>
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
        <h2 className="ap-h2">Trainers and owners</h2>
        <div className="table-wrap">
          <table className="ap-table">
            <thead><tr><th>Name</th><th>Role</th><th>Joined</th></tr></thead>
            <tbody>
              {staff.map((m) => (
                <tr key={m.user_id}>
                  <td>{m.profiles?.full_name || <span className="ap-muted">Unnamed</span>}</td>
                  <td><span className="pill">{m.role}</span></td>
                  <td className="ap-muted">{new Date(m.joined_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  )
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
function InviteForm({ orgId, onDone }: { orgId: string; onDone: () => void }) {
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<OrgRole>("trainee")
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState<string | null>(null)
  const [emailed, setEmailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setWarning(null)
    setLink(null)
    setEmailed(false)

    const address = email.trim().toLowerCase()
    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "")
    const acceptUrl = `${location.origin}/accept?invite=${token}`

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

    // Send the actual email. signInWithOtp mails a sign-in link and takes an
    // emailRedirectTo, so the recipient lands on /accept with the token
    // already in the URL and signed in — no password to invent before they
    // have even joined. It works from the browser with the anon key, which
    // auth.admin.inviteUserByEmail does not: that needs service_role and so
    // would need a server.
    const { error: mailError } = await supabase.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: acceptUrl, shouldCreateUser: true },
    })

    setBusy(false)
    // The invitation row exists either way, so the link below still works.
    // Failing to mail is worth saying out loud rather than swallowing: the
    // usual cause is Supabase's built-in SMTP rate limit, which is a handful
    // of messages an hour and not meant for real use.
    if (mailError) setWarning(`The invitation was created, but the email did not send: ${mailError.message}`)
    else setEmailed(true)

    setLink(acceptUrl)
    setEmail("")
    onDone()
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
          <select id="inv-role" value={role} onChange={(e) => setRole(e.target.value as OrgRole)}>
            <option value="trainee">Trainee</option>
            <option value="trainer">Trainer</option>
            <option value="owner">Owner</option>
          </select>
        </div>
        <button className="button button--light" type="submit" disabled={busy}>
          {busy ? "Working…" : "Create invitation"}
        </button>
      </form>
      {error && <p className="auth-error">{error}</p>}
      {warning && <p className="auth-error">{warning}</p>}
      {link && (
        <div className="invite-link">
          <p className="ap-muted">
            {emailed
              ? "Emailed. The link below is the same one — keep it in case the message does not arrive."
              : "Send this to them yourself."}{" "}
            It expires in 14 days and only works for the address it was
            issued to.
          </p>
          <code>{link}</code>
          <button className="auth-link" onClick={() => navigator.clipboard?.writeText(link)}>
            Copy
          </button>
        </div>
      )}
    </section>
  )
}

import { useCallback, useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { supabase } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import AppShell from "./AppShell"
import CourseAdmin from "./CourseAdmin"
import AdminPeople from "./AdminPeople"
import AdminInvoices from "./AdminInvoices"

type Overview = {
  organisations: number
  awaiting_verification: number
  suspended: number
  people: number
  sessions: number
  sessions_7d: number
  trials_ending_14d: number
}

type AdminOrg = {
  id: string
  name: string
  slug: string | null
  status: "pending" | "active" | "suspended"
  plan: "trial" | "starter" | "pro" | "enterprise"
  verified_at: string | null
  trial_ends_at: string | null
  created_at: string
  members: number
  sessions: number
}

const DAY = 86_400_000

export default function AdminConsole() {
  const { isPlatformAdmin, loading: authLoading } = useAuth()
  const [overview, setOverview] = useState<Overview | null>(null)
  const [orgs, setOrgs] = useState<AdminOrg[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    // Both are SECURITY DEFINER and check app_is_platform_admin() themselves.
    // The client-side guard below is for the UI; this is the real boundary.
    const [o, l] = await Promise.all([
      supabase.rpc("app_admin_overview"),
      supabase.rpc("app_admin_organisations"),
    ])
    setOverview((o.data as Overview) ?? null)
    setOrgs(((l.data as AdminOrg[]) ?? []))
    setLoading(false)
  }, [])

  useEffect(() => {
    if (isPlatformAdmin) void load()
  }, [isPlatformAdmin, load])

  async function patch(id: string, patch: Record<string, unknown>) {
    setBusyId(id)
    setError(null)
    const { error } = await supabase.from("organisations").update(patch).eq("id", id)
    setBusyId(null)
    if (error) return setError(error.message)
    await load()
  }

  if (authLoading) return <AppShell><p className="ap-muted">Loading…</p></AppShell>
  if (!isPlatformAdmin) return <Navigate to="/hub" replace />

  return (
    <AppShell>
      <header className="ap-head">
        <div>
          <p className="ap-eyebrow">Novice · all tenants</p>
          <h1 className="ap-title">
            Everything, <em>everywhere.</em>
          </h1>
        </div>
      </header>

      {overview && (
        <div className="stat-row">
          <Stat label="Organisations" value={overview.organisations} />
          <Stat label="Awaiting verification" value={overview.awaiting_verification} tone="warn" />
          <Stat label="Suspended" value={overview.suspended} tone="warn" />
          <Stat label="People" value={overview.people} />
          <Stat label="Sessions" value={overview.sessions} />
          <Stat label="Last 7 days" value={overview.sessions_7d} />
          <Stat label="Trials ending ≤14d" value={overview.trials_ending_14d} tone="warn" />
        </div>
      )}

      {error && <p className="auth-error">{error}</p>}

      <CourseAdmin />

      <AdminInvoices />

      <AdminPeople />

      <section className="ap-section">
        <h2 className="ap-h2">Organisations</h2>
        <p className="ap-muted">
          Unverified organisations are listed first — until one is verified its
          people cannot train, whatever plan it is on.
        </p>
        {loading && <p className="ap-muted">Loading…</p>}
        <div className="table-wrap">
          <table className="ap-table">
            <thead>
              <tr>
                <th>Organisation</th>
                <th>State</th>
                <th>Plan</th>
                <th>People</th>
                <th>Sessions</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orgs.map((o) => {
                const trialDays =
                  o.plan === "trial" && o.trial_ends_at
                    ? Math.ceil((new Date(o.trial_ends_at).getTime() - Date.now()) / DAY)
                    : null
                return (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.name}</strong>
                      <span className="ap-sub">
                        {o.slug ? `/${o.slug} · ` : ""}
                        created {new Date(o.created_at).toLocaleDateString()}
                      </span>
                    </td>
                    <td>
                      <span className={o.verified_at ? "pill pill--ok" : "pill pill--warn"}>
                        {o.verified_at ? "Verified" : "Unverified"}
                      </span>{" "}
                      {o.status !== "active" && <span className="pill pill--warn">{o.status}</span>}
                    </td>
                    <td>
                      <span className="pill">{o.plan}</span>
                      {trialDays !== null && (
                        <span className={trialDays > 7 ? "ap-sub" : "ap-sub ap-sub--warn"}>
                          {trialDays > 0 ? `${trialDays} days left` : "ended"}
                        </span>
                      )}
                    </td>
                    <td>{o.members}</td>
                    <td>{o.sessions}</td>
                    <td className="ap-actions">
                      {!o.verified_at && (
                        <button
                          className="auth-link"
                          disabled={busyId === o.id}
                          onClick={() => patch(o.id, { verified_at: new Date().toISOString(), status: "active" })}
                        >
                          Verify
                        </button>
                      )}
                      {o.plan === "trial" && (
                        <button
                          className="auth-link"
                          disabled={busyId === o.id}
                          onClick={() =>
                            patch(o.id, {
                              trial_ends_at: new Date(Date.now() + 30 * DAY).toISOString(),
                            })
                          }
                        >
                          +30 days
                        </button>
                      )}
                      <button
                        className="auth-link"
                        disabled={busyId === o.id}
                        onClick={() =>
                          patch(o.id, { status: o.status === "suspended" ? "active" : "suspended" })
                        }
                      >
                        {o.status === "suspended" ? "Unsuspend" : "Suspend"}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!loading && orgs.length === 0 && <p className="ap-muted">No organisations yet.</p>}
      </section>
    </AppShell>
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

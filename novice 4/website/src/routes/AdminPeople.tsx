import { useCallback, useEffect, useState } from "react"
import { supabase } from "../lib/supabase"

type Membership = {
  organisation_id: string
  organisation: string
  role: "owner" | "trainer" | "trainee"
  status: string
}

type Person = {
  user_id: string
  full_name: string | null
  email: string | null
  phone: string | null
  locale: string | null
  created_at: string
  email_confirmed: boolean
  last_sign_in_at: string | null
  is_platform_admin: boolean
  memberships: Membership[]
  sessions: number
  last_session: string | null
}

/**
 * Everyone, across every tenant. This is the screen support actually needs:
 * who is this person, where do they belong, can they sign in, have they ever
 * trained — without opening five others to find out.
 */
export default function AdminPeople() {
  const [people, setPeople] = useState<Person[]>([])
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState<string | null>(null)

  const load = useCallback(async (q: string) => {
    setLoading(true)
    const { data } = await supabase.rpc("app_admin_people", { p_query: q || null })
    setPeople((data as Person[]) ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    // Debounced so typing a name is not one request per keystroke.
    const t = setTimeout(() => void load(query.trim()), 250)
    return () => clearTimeout(t)
  }, [query, load])

  return (
    <section className="ap-section">
      <div className="ap-head">
        <div>
          <h2 className="ap-h2">People</h2>
          <p className="ap-muted">
            Every account on the platform. {people.length} shown.
          </p>
        </div>
        <div className="auth-field" style={{ marginBottom: 0, minWidth: 220 }}>
          <label htmlFor="people-q">Search</label>
          <input
            id="people-q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="name, email or phone"
          />
        </div>
      </div>

      {loading && <p className="ap-muted">Loading…</p>}

      <div className="table-wrap">
        <table className="ap-table">
          <thead>
            <tr>
              <th>Person</th>
              <th>Belongs to</th>
              <th>Sessions</th>
              <th>Last seen</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <>
                <tr key={p.user_id}>
                  <td>
                    <strong>{p.full_name || p.email || p.phone || "Unknown"}</strong>
                    <span className="ap-sub">
                      {p.email ?? "no email"}
                      {p.phone ? ` · ${p.phone}` : ""}
                    </span>
                    <span className="ap-sub">
                      {p.email_confirmed ? (
                        <span className="pill pill--ok">confirmed</span>
                      ) : (
                        <span className="pill pill--warn">unconfirmed</span>
                      )}{" "}
                      {p.is_platform_admin && <span className="pill">superadmin</span>}
                    </span>
                  </td>
                  <td>
                    {p.memberships.length === 0 ? (
                      <span className="ap-muted">No organisation</span>
                    ) : (
                      p.memberships.map((m) => (
                        <span key={m.organisation_id} className="ap-sub" style={{ marginTop: 0 }}>
                          {m.organisation} · <span className="pill">{m.role}</span>
                          {m.status !== "active" && <span className="pill pill--warn">{m.status}</span>}
                        </span>
                      ))
                    )}
                  </td>
                  <td>{p.sessions}</td>
                  <td className="ap-muted">
                    {p.last_sign_in_at ? new Date(p.last_sign_in_at).toLocaleDateString() : "never"}
                  </td>
                  <td>
                    <button
                      className="auth-link"
                      onClick={() => setOpen(open === p.user_id ? null : p.user_id)}
                    >
                      {open === p.user_id ? "Hide" : "Details"}
                    </button>
                  </td>
                </tr>
                {open === p.user_id && (
                  <tr key={p.user_id + "-d"}>
                    <td colSpan={5}>
                      <dl className="detail-grid">
                        <Detail label="User id" value={p.user_id} mono />
                        <Detail label="Language" value={p.locale ?? "—"} />
                        <Detail label="Registered" value={new Date(p.created_at).toLocaleString()} />
                        <Detail
                          label="Last session"
                          value={p.last_session ? new Date(p.last_session).toLocaleString() : "never trained"}
                        />
                      </dl>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      {!loading && people.length === 0 && (
        <p className="ap-muted">Nobody matches that.</p>
      )}
    </section>
  )
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className={mono ? "is-mono" : undefined}>{value}</dd>
    </div>
  )
}

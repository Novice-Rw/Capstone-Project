import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"

type Insights = {
  sessions: number
  people: number
  passed: number
  mean_score: number | null
  mean_bpm: number | null
  mean_depth_cm: number | null
  bands: { strong: number; adequate: number; weak: number }
  by_course: { course_id: string; sessions: number; mean_score: number | null }[]
  weekly: { week: string; sessions: number }[]
  faults: { label: string; mean_rate: number }[]
}

/** Model labels are snake_case keys; show them as words. */
function humanise(label: string) {
  return label.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())
}

export default function OrgInsights({ orgId }: { orgId: string }) {
  const [data, setData] = useState<Insights | null>(null)
  const [days, setDays] = useState(90)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      const { data } = await supabase.rpc("app_org_insights", { p_org: orgId, p_days: days })
      if (!cancelled) {
        setData((data as Insights) ?? null)
        setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [orgId, days])

  if (loading) return <section className="ap-section"><h2 className="ap-h2">Insights</h2><p className="ap-muted">Loading…</p></section>
  if (!data) return null

  const peak = Math.max(1, ...data.weekly.map((w) => w.sessions))
  const total = Math.max(1, data.sessions)

  return (
    <section className="ap-section">
      <div className="ap-head">
        <div>
          <h2 className="ap-h2">Insights</h2>
          <p className="ap-muted">
            What the model actually saw, across everyone who trained.
          </p>
        </div>
        <div className="ap-actions">
          {[30, 90, 365].map((d) => (
            <button
              key={d}
              className="auth-link"
              style={{ opacity: d === days ? 1 : 0.5 }}
              onClick={() => setDays(d)}
            >
              {d === 365 ? "1 year" : `${d} days`}
            </button>
          ))}
        </div>
      </div>

      {data.sessions === 0 ? (
        <p className="ap-muted">
          No sessions recorded in this window, so there is nothing to draw
          from yet.
        </p>
      ) : (
        <>
          <div className="stat-row">
            <Stat label="Sessions" value={String(data.sessions)} />
            <Stat label="People" value={String(data.people)} />
            <Stat label="Pass rate" value={`${Math.round((data.passed / total) * 100)}%`} />
            <Stat label="Mean score" value={data.mean_score != null ? `${data.mean_score}` : "—"} />
            <Stat label="Mean rate" value={data.mean_bpm != null ? `${data.mean_bpm} bpm` : "—"} />
            <Stat label="Mean depth" value={data.mean_depth_cm != null ? `${data.mean_depth_cm} cm` : "—"} />
          </div>

          <div className="insight-cols">
            <div>
              <h3 className="ap-h2">Competence spread</h3>
              {[
                ["Strong (80+)", data.bands.strong, "ok"],
                ["Adequate (60–79)", data.bands.adequate, ""],
                ["Weak (under 60)", data.bands.weak, "warn"],
              ].map(([label, n, tone]) => (
                <Bar key={label as string} label={label as string} value={n as number} of={total} tone={tone as string} />
              ))}
            </div>

            <div>
              <h3 className="ap-h2">What the model flags most</h3>
              {data.faults.length === 0 ? (
                <p className="ap-muted">No faults recorded.</p>
              ) : (
                data.faults.map((f) => (
                  <Bar
                    key={f.label}
                    label={humanise(f.label)}
                    value={Math.round(f.mean_rate * 100)}
                    of={100}
                    suffix="% of frames"
                    tone="warn"
                  />
                ))
              )}
              <p className="ap-muted">
                The share of each session the classifier spent in that state —
                what to teach next, rather than who to mark down.
              </p>
            </div>
          </div>

          {data.weekly.length > 0 && (
            <div className="ap-section">
              <h3 className="ap-h2">Sessions per week</h3>
              <div className="spark">
                {data.weekly.map((w) => (
                  <div
                    key={w.week}
                    className="spark__bar"
                    style={{ height: `${Math.max(4, (w.sessions / peak) * 100)}%` }}
                    title={`${w.week}: ${w.sessions}`}
                  />
                ))}
              </div>
            </div>
          )}

          {data.by_course.length > 0 && (
            <div className="table-wrap">
              <table className="ap-table">
                <thead><tr><th>Course</th><th>Sessions</th><th>Mean score</th></tr></thead>
                <tbody>
                  {data.by_course.map((c) => (
                    <tr key={c.course_id}>
                      <td>{c.course_id}</td>
                      <td>{c.sessions}</td>
                      <td>{c.mean_score ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  )
}

function Bar({ label, value, of, tone, suffix }: { label: string; value: number; of: number; tone?: string; suffix?: string }) {
  const pct = Math.round((value / Math.max(of, 1)) * 100)
  return (
    <div className="bar">
      <div className="bar__head">
        <span>{label}</span>
        <span className="ap-sub" style={{ marginTop: 0 }}>{suffix ? `${value}${suffix}` : `${value} · ${pct}%`}</span>
      </div>
      <div className="bar__track">
        <div className={tone ? `bar__fill bar__fill--${tone}` : "bar__fill"} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

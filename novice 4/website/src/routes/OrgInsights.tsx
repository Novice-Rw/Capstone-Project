import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import { DivergingBars, LineChart, RankedBars } from "./Charts"
import { buildReport } from "./insightsReport"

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

export default function OrgInsights({ orgId, orgName }: { orgId: string; orgName: string }) {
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
          <button
            className="auth-link"
            disabled={!data || data.sessions === 0}
            onClick={() => data && buildReport({ data, days, orgName, humanise })}
          >
            Download report
          </button>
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
              <p className="ap-muted">Where this organisation's sessions land.</p>
              <DivergingBars
                total={total}
                bands={[
                  { label: "Strong (80+)", value: data.bands.strong, tone: "good" },
                  { label: "Adequate (60–79)", value: data.bands.adequate, tone: "mid" },
                  { label: "Weak (under 60)", value: data.bands.weak, tone: "bad" },
                ]}
              />
            </div>

            <div>
              <h3 className="ap-h2">What the model flags most</h3>
              <p className="ap-muted">
                The share of a session the classifier spent in each state —
                what to teach next, rather than who to mark down.
              </p>
              <RankedBars
                unit="%"
                points={data.faults.map((f) => ({
                  label: humanise(f.label),
                  value: Math.round(f.mean_rate * 100),
                }))}
              />
            </div>
          </div>

          {data.weekly.length > 0 && (
            <div className="ap-section">
              <h3 className="ap-h2">Sessions per week</h3>
              <LineChart
                points={data.weekly.map((w) => ({ label: w.week, value: w.sessions }))}
              />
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


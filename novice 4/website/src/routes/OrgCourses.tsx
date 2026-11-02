import { useCallback, useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import type { Organisation } from "../lib/supabase"
import type { AdminCourse } from "./CourseAdmin"

/**
 * What this organisation has released to its people.
 *
 * Releasing is gated on the organisation being entitled — verified, not
 * suspended, and paying or inside its trial. The database enforces it in
 * org_courses_release; this only explains the refusal before it happens.
 */
export default function OrgCourses({
  org,
  canManage,
  onChange,
}: {
  org: Organisation
  canManage: boolean
  onChange?: () => void
}) {
  const [courses, setCourses] = useState<AdminCourse[]>([])
  const [released, setReleased] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const [c, r] = await Promise.all([
      supabase.from("courses").select("*").order("sort_order"),
      supabase.from("organisation_courses").select("course_id").eq("organisation_id", org.id),
    ])
    setCourses((c.data ?? []) as AdminCourse[])
    setReleased(new Set(((r.data ?? []) as { course_id: string }[]).map((x) => x.course_id)))
    setLoading(false)
  }, [org.id])

  useEffect(() => {
    void load()
  }, [load])

  const trialOver =
    org.plan === "trial" && org.trial_ends_at
      ? new Date(org.trial_ends_at).getTime() <= Date.now()
      : false
  const entitled = org.status === "active" && org.verified_at !== null && !trialOver

  const blockedReason = !entitled
    ? org.verified_at === null
      ? "Novice has not verified this organisation yet."
      : org.status === "suspended"
        ? "This organisation is suspended."
        : "The trial has ended — choose a plan to release courses."
    : null

  async function toggle(courseId: string, on: boolean) {
    setBusy(courseId)
    setError(null)
    const { error } = on
      ? await supabase.from("organisation_courses").insert({
          organisation_id: org.id,
          course_id: courseId,
        })
      : await supabase
          .from("organisation_courses")
          .delete()
          .eq("organisation_id", org.id)
          .eq("course_id", courseId)
    setBusy(null)
    if (error) return setError(error.message)
    await load()
    onChange?.()
  }

  return (
    <section className="ap-section">
      <h2 className="ap-h2">Courses</h2>
      <p className="ap-muted">
        Release a course and everyone in {org.name} can train on it. Withdraw
        it and they keep the record of what they already proved.
      </p>

      {blockedReason && (
        <div className="panel panel--warn">
          <strong>Releasing is paused</strong>
          <p>{blockedReason}</p>
        </div>
      )}
      {error && <p className="auth-error">{error}</p>}
      {loading && <p className="ap-muted">Loading…</p>}

      <div className="course-grid">
        {courses
          .filter((c) => c.status !== "draft")
          .map((c) => {
            const on = released.has(c.id)
            const soon = c.status === "coming_soon"
            return (
              <article key={c.id} className={soon ? "course-card course-card--soon" : "course-card"}>
                <div className="course-card__head">
                  <h3>{c.name}</h3>
                  {soon ? (
                    <span className="pill">Coming soon</span>
                  ) : on ? (
                    <span className="pill pill--ok">Released</span>
                  ) : (
                    <span className="pill">Not released</span>
                  )}
                </div>
                {c.description && <p className="ap-muted">{c.description}</p>}
                {c.eshs_module && <span className="ap-sub">ESHS module {c.eshs_module}</span>}

                {soon ? (
                  <p className="course-card__blocked">
                    Not ready yet — the model that scores this technique is
                    still in training.
                  </p>
                ) : canManage ? (
                  <button
                    className={on ? "auth-link" : "button button--light"}
                    disabled={busy === c.id || (!on && !entitled)}
                    onClick={() => toggle(c.id, !on)}
                  >
                    {busy === c.id ? "Working…" : on ? "Withdraw" : "Release to everyone"}
                  </button>
                ) : null}
              </article>
            )
          })}
      </div>
    </section>
  )
}

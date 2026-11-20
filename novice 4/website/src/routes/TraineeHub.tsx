import { Link, Navigate } from "react-router-dom"
import { useEffect, useState } from "react"
import { supabase, type Course, type TrainingGate, type TrainingSession } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import AppShell from "./AppShell"
import { NOVICE_CONFIG } from "../config"

type ReleasedCourse = Course & { gate: TrainingGate | null; released: boolean }

export default function TraineeHub() {
  const { user, activeOrg, emailVerified, workspaces } = useAuth()
  const [courses, setCourses] = useState<ReleasedCourse[]>([])
  const [history, setHistory] = useState<TrainingSession[]>([])
  const [loading, setLoading] = useState(true)

  const org = activeOrg?.organisation

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)

      // History is deliberately not filtered by organisation. A person keeps
      // everything they ever proved, at every employer — see the read policy
      // on training_sessions.
      const historyReq = supabase
        .from("training_sessions")
        .select("*")
        .order("ended_at", { ascending: false })
        .limit(50)

      // The whole catalogue, not only what this organisation has released.
      // A trainee should be able to see what exists and what is coming;
      // draft courses are filtered out by RLS, not here.
      const catalogueReq = supabase.from("courses").select("*").order("sort_order")

      const releasedReq = org
        ? supabase
            .from("organisation_courses")
            .select("course_id")
            .eq("organisation_id", org.id)
        : Promise.resolve({ data: [], error: null } as never)

      const [historyRes, releasedRes, catalogueRes] = await Promise.all([
        historyReq,
        releasedReq,
        catalogueReq,
      ])
      if (cancelled) return

      setHistory((historyRes.data ?? []) as TrainingSession[])

      const releasedIds = new Set(
        ((releasedRes.data ?? []) as { course_id: string }[]).map((r) => r.course_id),
      )
      const released = ((catalogueRes.data ?? []) as Course[]).map((c) => ({
        ...c,
        released: releasedIds.has(c.id),
      }))

      // Ask the database for the gate rather than recomputing the rules here.
      // One source of truth means the button and the INSERT policy can never
      // disagree about who may train.
      const withGates: ReleasedCourse[] = await Promise.all(
        released.map(async (c) => {
          // Only ask the gate about courses that could plausibly start; a
          // coming-soon course has nothing to decide.
          if (!org || !c.released || c.status !== "live") return { ...c, gate: null }
          const { data } = await supabase.rpc("app_training_gate", {
            p_org: org.id,
            p_course: c.id,
          })
          return { ...c, gate: (data as TrainingGate) ?? null }
        }),
      )

      if (!cancelled) {
        setCourses(withGates)
        setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [org?.id])

  const trialDaysLeft =
    org?.plan === "trial" && org.trial_ends_at
      ? Math.ceil((new Date(org.trial_ends_at).getTime() - Date.now()) / 86_400_000)
      : null

  // A guest reviewer's sandbox is about readiness, and the camera app returns
  // here after a session; send them to the screen that counts it.
  if (org?.is_demo) return <Navigate to="/readiness" replace />

  return (
    <AppShell>
      <h1 className="app-h1">Your training</h1>

      {activeOrg && activeOrg.role !== "trainee" && (
        <Panel tone="info" title="You are staff in this organisation">
          Training is recorded against trainees. You can see the catalogue
          here, and everything your people have proved is on the Team screen.
        </Panel>
      )}

      {workspaces.length === 0 && (
        <Panel tone="warn" title="You are not part of an organisation yet">
          Novice training is released by an organisation — an employer, a
          training provider or a school. Ask yours to invite you, using the
          address <strong>{user?.email}</strong>.
          <br />
          Just exploring?{" "}
          <Link to="/try">Open a sample organisation</Link> to see readiness
          alerts, the risk map and the action planner, or{" "}
          <a href="/app/consent?course=cpr">try a CPR practice session</a>.
        </Panel>
      )}

      {!emailVerified && workspaces.length > 0 && (
        <Panel tone="warn" title="Confirm your email to start training">
          We sent a link to <strong>{user?.email}</strong>. Until it is
          confirmed you can look around, but you cannot record a session.
        </Panel>
      )}

      {org && org.verified_at === null && (
        <Panel tone="warn" title={`${org.name} is awaiting verification`}>
          Novice verifies every organisation before its people can train. This
          usually takes a day or two.
        </Panel>
      )}

      {trialDaysLeft !== null && (
        <Panel tone={trialDaysLeft > 3 ? "info" : "warn"} title="Trial">
          {trialDaysLeft > 0
            ? `${org!.name} is on a trial with ${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"} left.`
            : `${org!.name}'s trial has ended. Training is paused until a plan is chosen.`}
        </Panel>
      )}

      <section className="app-section">
        <h2 className="ap-h2">Courses</h2>
        {loading && <p className="app-muted">Loading…</p>}
        {!loading && courses.length === 0 && (
          <p className="ap-muted">The catalogue is empty.</p>
        )}
        <div className="course-grid">
          {courses.map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </div>
      </section>

      <section className="app-section">
        <h2 className="app-h2">Your record</h2>
        <p className="app-muted">
          Everything you have completed, at every organisation. Sessions stay
          attached to where you earned them.
        </p>
        {history.length === 0 ? (
          <p className="app-muted">No sessions yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="app-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Course</th>
                  <th>Organisation</th>
                  <th>Score</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {history.map((s) => (
                  <tr key={s.id}>
                    <td>{new Date(s.ended_at).toLocaleDateString()}</td>
                    <td>{s.course_id}</td>
                    <td>{s.organisation_name ?? "—"}</td>
                    <td>{s.score != null ? `${s.score}%` : "—"}</td>
                    <td>
                      <span className={s.passed ? "pill pill--ok" : "pill pill--warn"}>
                        {s.passed ? "Passed" : "Needs work"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  )
}

function CourseCard({ course }: { course: ReleasedCourse }) {
  const gate = course.gate
  const soon = course.status !== "live"
  const notReleased = !course.released

  // Four states, each with a different thing for the reader to do, so each
  // says which one it is rather than showing the same dead button.
  const reason = soon
    ? "Coming soon — the model that scores this technique is still in training."
    : notReleased
      ? "Your organisation has not released this course yet."
      : !gate
        ? "Checking…"
        : !gate.is_trainee
          ? "Training is recorded for trainees. Your account is staff here, so sessions you ran would sit in the same evidence as the people you assess."
        : !gate.email_verified
          ? "Confirm your email address first."
          : !gate.member
            ? "You are not an active member of this organisation."
            : !gate.org_entitled
              ? "Your organisation's access is paused — it is unverified, suspended, or its trial has ended."
              : !gate.can_train
                ? "Not available to you yet."
                : null

  return (
    <article className={soon ? "course-card course-card--soon" : "course-card"}>
      <div className="course-card__head">
        <h3>{course.name}</h3>
        {soon ? (
          <span className="pill">Coming soon</span>
        ) : notReleased ? (
          <span className="pill">Not released</span>
        ) : reason === null ? (
          <span className="pill pill--ok">Ready</span>
        ) : (
          <span className="pill pill--warn">Locked</span>
        )}
      </div>

      {course.description && <p className="ap-muted">{course.description}</p>}
      {course.eshs_module && <span className="ap-sub">ESHS module {course.eshs_module}</span>}

      {reason ? (
        <p className="course-card__blocked">{reason}</p>
      ) : (
        <a className="button button--light" href={`${NOVICE_CONFIG.sessionUrl}?course=${course.id}`}>
          Start session
        </a>
      )}
    </article>
  )
}

function Panel({
  tone,
  title,
  children,
}: {
  tone: "info" | "warn"
  title: string
  children: React.ReactNode
}) {
  return (
    <div className={`panel panel--${tone}`}>
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  )
}

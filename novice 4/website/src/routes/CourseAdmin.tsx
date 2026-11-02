import { useCallback, useEffect, useState, type FormEvent } from "react"
import { supabase } from "../lib/supabase"

export type CourseStatus = "draft" | "coming_soon" | "live"

export type AdminCourse = {
  id: string
  name: string
  description: string | null
  status: CourseStatus
  sort_order: number
  eshs_module: number | null
  assessment_mode: "continuous" | "sequence" | "guidance"
  template_id: string | null
}

export type Template = {
  id: string
  name: string
  description: string
  assessment_mode: AdminCourse["assessment_mode"]
  default_rubric: Record<string, unknown>
}

const STATUS_LABEL: Record<CourseStatus, string> = {
  draft: "Draft",
  coming_soon: "Coming soon",
  live: "Live",
}

/**
 * Novice's own catalogue. Organisations release from it; they do not add to
 * it, because a course only exists once there is a model that can score it.
 */
export default function CourseAdmin() {
  const [courses, setCourses] = useState<AdminCourse[]>([])
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [c, t] = await Promise.all([
      supabase.from("courses").select("*").order("sort_order"),
      supabase.from("course_templates").select("*").order("id"),
    ])
    setCourses((c.data ?? []) as AdminCourse[])
    setTemplates((t.data ?? []) as Template[])
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function setStatus(id: string, status: CourseStatus) {
    setBusy(id)
    setError(null)
    const { error } = await supabase.from("courses").update({ status }).eq("id", id)
    setBusy(null)
    if (error) return setError(error.message)
    await load()
  }

  return (
    <section className="ap-section">
      <div className="ap-head">
        <div>
          <h2 className="ap-h2">Course catalogue</h2>
          <p className="ap-muted">
            Live courses can be released by an organisation. Coming soon is
            visible to trainees but cannot be released. Draft is only visible
            here.
          </p>
        </div>
        <button className="auth-link" onClick={() => setAdding((v) => !v)}>
          {adding ? "Cancel" : "New course"}
        </button>
      </div>

      {error && <p className="auth-error">{error}</p>}

      {adding && (
        <NewCourse
          templates={templates}
          existingIds={courses.map((c) => c.id)}
          onDone={async () => {
            setAdding(false)
            await load()
          }}
        />
      )}

      {loading && <p className="ap-muted">Loading…</p>}

      <div className="table-wrap">
        <table className="ap-table">
          <thead>
            <tr>
              <th>Course</th>
              <th>Assessment</th>
              <th>Status</th>
              <th>Move to</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.id}>
                <td>
                  <strong>{c.name}</strong>
                  <span className="ap-sub">
                    {c.id}
                    {c.eshs_module ? ` · ESHS module ${c.eshs_module}` : ""}
                  </span>
                  {c.description && <span className="ap-sub">{c.description}</span>}
                </td>
                <td>
                  <span className="pill">{c.assessment_mode}</span>
                </td>
                <td>
                  <span className={c.status === "live" ? "pill pill--ok" : "pill"}>
                    {STATUS_LABEL[c.status]}
                  </span>
                </td>
                <td className="ap-actions">
                  {(["draft", "coming_soon", "live"] as CourseStatus[])
                    .filter((s) => s !== c.status)
                    .map((s) => (
                      <button
                        key={s}
                        className="auth-link"
                        disabled={busy === c.id}
                        onClick={() => setStatus(c.id, s)}
                      >
                        {STATUS_LABEL[s]}
                      </button>
                    ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function NewCourse({
  templates,
  existingIds,
  onDone,
}: {
  templates: Template[]
  existingIds: string[]
  onDone: () => void
}) {
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "")
  const [name, setName] = useState("")
  const [id, setId] = useState("")
  const [description, setDescription] = useState("")
  const [module, setModule] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const template = templates.find((t) => t.id === templateId)

  // A slug the trainee will never see but every row keys on, so it is
  // derived rather than typed — a typo here is permanent.
  function slugify(v: string) {
    return v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const courseId = id || slugify(name)
    if (!courseId) return setError("Give the course a name.")
    if (existingIds.includes(courseId)) return setError(`A course with id "${courseId}" already exists.`)
    if (!template) return setError("Pick a template.")

    setBusy(true)
    setError(null)
    const { error } = await supabase.from("courses").insert({
      id: courseId,
      name: name.trim(),
      description: description.trim() || null,
      eshs_module: module ? Number(module) : null,
      assessment_mode: template.assessment_mode,
      template_id: template.id,
      rubric: template.default_rubric,
      // New courses start as drafts. Nothing reaches a trainee until it is
      // deliberately moved on, and nothing can be released until it is live.
      status: "draft",
      sort_order: 100,
    })
    setBusy(false)
    if (error) return setError(error.message)
    onDone()
  }

  return (
    <form className="new-course" onSubmit={submit}>
      <div className="auth-field">
        <label htmlFor="nc-template">Template</label>
        <select id="nc-template" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        {template && <span className="auth-hint">{template.description}</span>}
      </div>

      <div className="auth-field">
        <label htmlFor="nc-name">Name</label>
        <input
          id="nc-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setId(slugify(e.target.value))
          }}
          required
        />
        {id && <span className="auth-hint">id: {id}</span>}
      </div>

      <div className="auth-field">
        <label htmlFor="nc-module">ESHS module</label>
        <input id="nc-module" type="number" min={1} max={20} value={module} onChange={(e) => setModule(e.target.value)} />
      </div>

      <div className="auth-field new-course__wide">
        <label htmlFor="nc-desc">Description</label>
        <input id="nc-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>

      {error && <p className="auth-error new-course__wide">{error}</p>}

      <button className="button button--light" type="submit" disabled={busy}>
        {busy ? "Working…" : "Create as draft"}
      </button>
    </form>
  )
}

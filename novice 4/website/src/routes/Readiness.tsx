import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { supabase } from "../lib/supabase"
import { useAuth } from "../lib/auth"
import AppShell from "./AppShell"

/**
 * Readiness risk: where an emergency would find nobody able to respond.
 *
 * The score is computed in the database by app_compute_org_risk(), a sum of
 * named factors. This screen never calculates risk itself; it only shows the
 * factors the database reports, so what a reviewer reads is exactly why the
 * alert was raised. Only shift-level counts are shown, never individuals.
 */

type Factor = { key: string; points: number; max: number; detail: string }
type Anomaly = { type: string; detail: string }

type Site = {
  id: string
  name: string
  district: string
  lat: number | null
  lng: number | null
  hazards: string[]
  headcount_day: number
  headcount_night: number
  facility_name: string | null
  facility_minutes: number | null
  rural: boolean
  lead_label: string | null
  context_source: string | null
}

type Alert = {
  id: string
  site_id: string
  shift: "day" | "night"
  level: "low" | "medium" | "high"
  score: number
  factors: Factor[]
  explanation: string
  what_would_help: string | null
  anomalies: Anomaly[]
  owner_label: string | null
  status: "open" | "acknowledged" | "resolved"
  computed_at: string
}

type Action = {
  id: string
  alert_id: string
  kind: string
  title: string
  owner_label: string
  due_date: string
  status: "open" | "in_progress" | "done"
}

type GuestPractice = {
  score: number | null
  passed: boolean | null
  total_compressions: number | null
  mean_bpm: number | null
  duration_seconds: number | null
  ended_at: string
}

/** The camera app's per-device id (Flutter shared_preferences on web). */
function cameraDeviceId(): string | null {
  try {
    const raw = localStorage.getItem("flutter.novice_device_id_v1")
    if (!raw) return null
    const v = raw.startsWith('"') ? (JSON.parse(raw) as string) : raw
    return /^dev_[0-9a-f]{32}$/.test(v) ? v : null
  } catch {
    return null
  }
}

const FACTOR_NAMES: Record<string, string> = {
  coverage: "Trained-responder coverage",
  lapsing: "Certifications lapsing",
  response: "Distance to care",
  hazards: "Workplace hazards",
  rural: "Rural location",
  technique: "Technique drift (unusual pattern)",
  practice: "Practice drop (unusual pattern)",
}

const LEVEL_COLOUR = { high: "#c2410c", medium: "#ca8a04", low: "#3f8f3a" } as const
const SMALL_GROUP = 5

export default function Readiness() {
  const { activeOrg } = useAuth()
  const org = activeOrg?.organisation
  const isStaff = activeOrg?.role === "owner" || activeOrg?.role === "trainer"
  const isOwner = activeOrg?.role === "owner"

  const [sites, setSites] = useState<Site[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [actions, setActions] = useState<Action[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [focus, setFocus] = useState<string | null>(null)
  const [practice, setPractice] = useState<GuestPractice | null>(null)

  const load = useCallback(async () => {
    if (!org) return
    setLoading(true)
    const [s, a, p] = await Promise.all([
      supabase.from("sites").select("*").eq("organisation_id", org.id).order("name"),
      supabase.from("risk_alerts").select("*").eq("organisation_id", org.id).order("score", { ascending: false }),
      supabase.from("prevention_actions").select("*").eq("organisation_id", org.id).order("due_date"),
    ])
    if (s.error || a.error || p.error) setError((s.error ?? a.error ?? p.error)!.message)
    setSites((s.data ?? []) as Site[])
    setAlerts((a.data ?? []) as Alert[])
    setActions((p.data ?? []) as Action[])
    setLoading(false)
  }, [org?.id])

  useEffect(() => {
    if (!org) return
    ;(async () => {
      // A guest's own CPR session, uploaded by the camera app under this
      // device's id, is counted in their sandbox before the alerts load.
      if (org.is_demo) {
        const { data } = await supabase.rpc("app_claim_guest_sessions", { p_device: cameraDeviceId() })
        const res = data as { latest?: GuestPractice | null } | null
        if (res?.latest) setPractice(res.latest)
      }
      await load()
    })()
  }, [load, org?.id, org?.is_demo])

  async function recompute() {
    if (!org) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.rpc("app_compute_org_risk", { p_org: org.id })
    if (error) setError(error.message)
    await load()
    setBusy(false)
  }

  async function setActionStatus(id: string, status: Action["status"]) {
    const { error } = await supabase
      .from("prevention_actions")
      .update({ status, completed_at: status === "done" ? new Date().toISOString() : null })
      .eq("id", id)
    if (error) setError(error.message)
    await load()
  }

  async function acknowledge(id: string) {
    const { error } = await supabase.from("risk_alerts").update({ status: "acknowledged" }).eq("id", id)
    if (error) setError(error.message)
    await load()
  }

  const siteById = useMemo(() => new Map(sites.map((s) => [s.id, s])), [sites])
  const open = alerts.filter((a) => a.status !== "resolved")
  const high = open.filter((a) => a.level === "high").length
  const medium = open.filter((a) => a.level === "medium").length
  const overdue = actions.filter((a) => a.status !== "done" && new Date(a.due_date) < new Date()).length
  const anomalyCount = open.reduce((n, a) => n + (a.anomalies?.length ?? 0), 0)

  if (!org) {
    return (
      <AppShell>
        <h1 className="ap-title">No organisation</h1>
        <p className="ap-lede">Readiness belongs to an organisation and you are not a member of one.</p>
      </AppShell>
    )
  }
  if (!isStaff) {
    return (
      <AppShell>
        <h1 className="ap-title">Readiness is for staff</h1>
        <p className="ap-lede">Owners and trainers see readiness risk. Your own record is on the Training screen.</p>
      </AppShell>
    )
  }

  return (
    <AppShell>
      {org.is_demo && (
        <div className="panel panel--info rd-demo-banner">
          <p>
            <strong>Sample workspace.</strong> Every site, person and score here is sample data created
            for you alone, so you can explore without an invitation. Travel times are illustrative
            estimates. It is deleted after two days.
          </p>
          <p>
            <strong>Try it yourself:</strong> you are rostered on the <em>night shift at Nyagatare dairy
            collection</em>, the site with no trained responder. Run a CPR practice session (camera on,
            a cushion works as a manikin), then come back here. Your session is scored, and a pass
            counts you as a trained responder, so you can watch that alert drop.
          </p>
          <div className="rd-demo-actions">
            <a className="button button--small" href="/app/consent?course=cpr">
              Start CPR practice
            </a>
            <span className="ap-muted">Works in Chrome, Edge or Safari with a camera. About 2 minutes.</span>
          </div>
          {practice && (
            <p className="rd-practice" role="status">
              <strong>Your latest session:</strong> score {practice.score ?? "—"}/100
              {practice.total_compressions != null && ` · ${practice.total_compressions} compressions`}
              {practice.mean_bpm != null && ` · ${Math.round(Number(practice.mean_bpm))} per minute`}
              {" · "}
              {practice.passed
                ? "Passed: you now count as a trained responder on the Nyagatare night shift."
                : "Not yet a pass (60+ needed): it is recorded as practice. Try again to count as a responder."}
            </p>
          )}
        </div>
      )}

      <header className="ap-head">
        <div>
          <p className="ap-eyebrow">{org.name}</p>
          <h1 className="ap-title">
            Where help would <em>not come.</em>
          </h1>
          <p className="ap-lede">
            Novice combines who can perform CPR (from scored practice), workplace data (sites, shifts,
            hazards) and the health and environmental context around each site (distance to care,
            rurality) to flag where an emergency would find nobody ready, and explains every alert.
          </p>
        </div>
        <div className="ap-actions">
          <button className="button button--small" onClick={recompute} disabled={busy}>
            {busy ? "Recalculating…" : "Recalculate risk"}
          </button>
        </div>
      </header>

      {error && <div className="panel panel--warn">{error}</div>}

      <div className="stat-row">
        <Stat label="High-risk shifts" value={high} warn={high > 0} />
        <Stat label="Medium-risk shifts" value={medium} warn={medium > 0} />
        <Stat label="Unusual patterns" value={anomalyCount} warn={anomalyCount > 0} />
        <Stat label="Actions overdue" value={overdue} warn={overdue > 0} />
        <Stat label="Sites" value={sites.length} />
      </div>

      <section className="ap-section">
        <h2 className="ap-h2">Risk map</h2>
        <p className="ap-muted">Each site is coloured by its highest open alert. Click a site to see why.</p>
        <RiskMap sites={sites} alerts={open} onPick={setFocus} />
      </section>

      <section className="ap-section">
        <h2 className="ap-h2">Smart risk alerts</h2>
        {loading && <p className="ap-muted">Loading…</p>}
        {!loading && sites.length === 0 && (
          <p className="ap-muted">
            No sites yet. {isOwner ? "Add your first site below, then recalculate." : "Ask an owner to add sites."}
          </p>
        )}
        {!loading && sites.length > 0 && open.length === 0 && (
          <p className="ap-muted">No open alerts. Every rostered shift has enough current responders.</p>
        )}
        <div className="rd-alerts">
          {open.map((a) => {
            const site = siteById.get(a.site_id)
            const head = site ? (a.shift === "day" ? site.headcount_day : site.headcount_night) : 0
            const mine = actions.filter((x) => x.alert_id === a.id)
            return (
              <article
                key={a.id}
                id={`alert-${a.site_id}`}
                className={`rd-alert rd-alert--${a.level}${focus === a.site_id ? " is-focus" : ""}`}
              >
                <header className="rd-alert__head">
                  <div>
                    <span className={`rd-level rd-level--${a.level}`}>{a.level} · {a.score}/100</span>
                    <h3>
                      {site?.name ?? "Site"} · {a.shift} shift
                    </h3>
                    <p className="ap-muted">
                      {site?.district} · {head} people on shift
                      {head < SMALL_GROUP && " · small group: counts only, no individual data shown"}
                    </p>
                  </div>
                  <div className="rd-owner">
                    <span>Responsible for follow-up</span>
                    <strong>{a.owner_label ?? "Organisation owner"}</strong>
                    {a.status === "open" ? (
                      <button className="text-button" onClick={() => acknowledge(a.id)}>
                        Acknowledge
                      </button>
                    ) : (
                      <span className="pill">Acknowledged</span>
                    )}
                  </div>
                </header>

                <p className="rd-why">
                  <strong>Why this alert was raised: </strong>
                  {a.explanation}
                </p>

                {a.anomalies?.length > 0 && (
                  <ul className="rd-anoms">
                    {a.anomalies.map((x, i) => (
                      <li key={i}>
                        <span className="pill pill--warn">Unusual pattern</span> {x.detail}
                      </li>
                    ))}
                  </ul>
                )}

                <details className="rd-factors">
                  <summary>How the score was calculated</summary>
                  <table className="ap-table">
                    <thead>
                      <tr><th>Factor</th><th>Points</th><th>Evidence</th></tr>
                    </thead>
                    <tbody>
                      {a.factors.map((f) => (
                        <tr key={f.key}>
                          <td>{FACTOR_NAMES[f.key] ?? f.key}</td>
                          <td>
                            <span className="rd-bar" aria-hidden="true">
                              <span style={{ width: `${(100 * f.points) / f.max}%` }} />
                            </span>
                            {f.points}/{f.max}
                          </td>
                          <td className="ap-muted">{f.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {site?.context_source && <p className="ap-muted">Context source: {site.context_source}</p>}
                </details>

                {a.what_would_help && (
                  <p className="rd-help">
                    <strong>What would lower it: </strong>
                    {a.what_would_help}
                  </p>
                )}

                {mine.length > 0 && (
                  <div className="rd-plan">
                    <h4>Prevention action plan</h4>
                    <ul>
                      {mine.map((x) => (
                        <ActionRow key={x.id} action={x} onStatus={setActionStatus} />
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </section>

      <section className="ap-section">
        <h2 className="ap-h2">How Novice protects privacy</h2>
        <ul className="rd-privacy">
          <li>Camera video never leaves the trainee's device; only body-landmark coordinates are scored.</li>
          <li>Alerts are built from shift-level counts. No alert names or ranks an individual trainee.</li>
          <li>Groups smaller than {SMALL_GROUP} people are flagged so the screen shows counts only.</li>
          <li>Only an organisation's owners and trainers can see its readiness; row-level security enforces this in the database.</li>
          <li>Every alert has one named person responsible for follow-up, and every action has an owner and a due date.</li>
        </ul>
      </section>

      {isOwner && <AddSite orgId={org.id} onDone={recompute} />}
    </AppShell>
  )
}

function Stat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className={warn ? "stat stat--warn" : "stat"}>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  )
}

function ActionRow({ action, onStatus }: { action: Action; onStatus: (id: string, s: Action["status"]) => void }) {
  const late = action.status !== "done" && new Date(action.due_date) < new Date()
  return (
    <li className={`rd-action${action.status === "done" ? " is-done" : ""}`}>
      <div>
        <strong>{action.title}</strong>
        <span className="ap-muted">
          {" "}· Owner: {action.owner_label} · Due {new Date(action.due_date).toLocaleDateString()}
          {late && <span className="pill pill--warn"> Overdue</span>}
        </span>
      </div>
      <select
        value={action.status}
        onChange={(e) => onStatus(action.id, e.target.value as Action["status"])}
        aria-label="Action status"
      >
        <option value="open">Open</option>
        <option value="in_progress">In progress</option>
        <option value="done">Done</option>
      </select>
    </li>
  )
}

function RiskMap({ sites, alerts, onPick }: { sites: Site[]; alerts: Alert[]; onPick: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    if (!ref.current || mapRef.current) return
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView([-1.95, 29.9], 8)
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map)
    mapRef.current = map
    layerRef.current = L.layerGroup().addTo(map)
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    layer.clearLayers()
    const rank = { high: 3, medium: 2, low: 1 } as const
    sites.forEach((s) => {
      if (s.lat == null || s.lng == null) return
      const worst = alerts
        .filter((a) => a.site_id === s.id)
        .sort((a, b) => rank[b.level] - rank[a.level])[0]
      const level = worst?.level ?? "low"
      const marker = L.circleMarker([s.lat, s.lng], {
        radius: 9 + Math.min(12, (s.headcount_day + s.headcount_night) / 6),
        color: LEVEL_COLOUR[level],
        fillColor: LEVEL_COLOUR[level],
        fillOpacity: 0.55,
        weight: 2,
      })
      marker.bindTooltip(
        `<strong>${escapeHtml(s.name)}</strong><br/>${escapeHtml(s.district)} · ${
          worst ? `${worst.level} risk (${worst.score}/100), ${worst.shift} shift` : "no open alert"
        }`,
      )
      marker.on("click", () => {
        onPick(s.id)
        document.getElementById(`alert-${s.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
      })
      marker.addTo(layer)
    })
  }, [sites, alerts, onPick])

  return (
    <div className="rd-map-wrap">
      <div ref={ref} className="rd-map" role="img" aria-label="Map of sites coloured by readiness risk" />
      <div className="rd-legend">
        {(["high", "medium", "low"] as const).map((l) => (
          <span key={l}>
            <i style={{ background: LEVEL_COLOUR[l] }} /> {l}
          </span>
        ))}
      </div>
    </div>
  )
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
}

const HAZARDS = ["road", "water", "height", "crowd", "machinery"]

function AddSite({ orgId, onDone }: { orgId: string; onDone: () => void }) {
  const [msg, setMsg] = useState<string | null>(null)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const num = (k: string) => (f.get(k) ? Number(f.get(k)) : null)
    const { error } = await supabase.from("sites").insert({
      organisation_id: orgId,
      name: String(f.get("name") ?? "").trim(),
      district: String(f.get("district") ?? "").trim(),
      lat: num("lat"),
      lng: num("lng"),
      headcount_day: num("hd") ?? 0,
      headcount_night: num("hn") ?? 0,
      facility_name: String(f.get("facility") ?? "").trim() || null,
      facility_minutes: num("minutes"),
      rural: f.get("rural") === "on",
      hazards: HAZARDS.filter((h) => f.get(`hz_${h}`) === "on"),
      lead_label: String(f.get("lead") ?? "").trim() || null,
      context_source: "Entered by the organisation",
    })
    if (error) {
      setMsg(error.message)
      return
    }
    e.currentTarget.reset()
    setMsg("Site added. Risk recalculated.")
    onDone()
  }

  return (
    <section className="ap-section">
      <h2 className="ap-h2">Add a site</h2>
      <form className="rd-form" onSubmit={submit}>
        <label>Site name<input name="name" required maxLength={120} /></label>
        <label>District<input name="district" required /></label>
        <label>Latitude<input name="lat" type="number" step="any" /></label>
        <label>Longitude<input name="lng" type="number" step="any" /></label>
        <label>People on day shift<input name="hd" type="number" min={0} defaultValue={0} /></label>
        <label>People on night shift<input name="hn" type="number" min={0} defaultValue={0} /></label>
        <label>Nearest health facility<input name="facility" /></label>
        <label>Minutes to reach it<input name="minutes" type="number" min={0} /></label>
        <label>Responsible for follow-up<input name="lead" placeholder="Name and role" /></label>
        <fieldset>
          <legend>Hazards</legend>
          {HAZARDS.map((h) => (
            <label key={h} className="rd-check"><input type="checkbox" name={`hz_${h}`} /> {h}</label>
          ))}
          <label className="rd-check"><input type="checkbox" name="rural" /> Rural location</label>
        </fieldset>
        <button className="button button--small" type="submit">Add site</button>
        {msg && <p className="ap-muted" role="status">{msg}</p>}
      </form>
    </section>
  )
}

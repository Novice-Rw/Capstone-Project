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

/**
 * Opens a printable report in a new tab and sends it to the print dialogue,
 * where every browser offers "Save as PDF".
 *
 * Done this way rather than with a PDF library because the report is a page
 * of numbers and a chart, the browser already renders both, and shipping a
 * PDF engine to every visitor to produce one occasional document is a poor
 * trade on a connection this product is meant to work on.
 */
export function buildReport({
  data,
  days,
  orgName,
  humanise,
}: {
  data: Insights
  days: number
  orgName: string
  humanise: (s: string) => string
}) {
  const total = Math.max(1, data.sessions)
  const pct = (n: number) => Math.round((n / total) * 100)
  const generated = new Date().toLocaleString()
  const window_ = days === 365 ? "the last year" : `the last ${days} days`

  const peak = Math.max(1, ...data.weekly.map((w) => w.sessions))
  const W = 680, H = 150, padL = 30, padB = 22, padT = 10
  const innerW = W - padL - 10, innerH = H - padT - padB
  const x = (i: number) =>
    padL + (data.weekly.length === 1 ? innerW / 2 : (i / Math.max(data.weekly.length - 1, 1)) * innerW)
  const y = (v: number) => padT + innerH - (v / peak) * innerH
  const line = data.weekly.map((w, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(w.sessions).toFixed(1)}`).join(" ")

  const esc = (v: unknown) =>
    String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!))

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<title>${esc(orgName)} — Novice training report</title>
<style>
  @page { margin: 18mm; }
  body { font: 13px/1.6 Arial, Helvetica, sans-serif; color: #0a0a0a; margin: 0; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 11px; letter-spacing: .12em; text-transform: uppercase;
       color: #6b6964; margin: 26px 0 8px; }
  .meta { color: #6b6964; font-size: 11px; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px;
          background: #e3e1dc; border: 1px solid #e3e1dc; }
  .cell { background: #fff; padding: 10px 12px; }
  .cell b { display: block; font-size: 20px; }
  .cell span { font-size: 9px; letter-spacing: .1em; text-transform: uppercase; color: #6b6964; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { text-align: left; font-size: 9px; letter-spacing: .1em; text-transform: uppercase;
       color: #6b6964; border-bottom: 1px solid #e3e1dc; padding: 7px 8px 7px 0; }
  td { padding: 8px 8px 8px 0; border-bottom: 1px solid #f0efec; }
  .bar { height: 7px; background: #f0efec; }
  .bar i { display: block; height: 100%; }
  .foot { margin-top: 28px; font-size: 10px; color: #6b6964; border-top: 1px solid #e3e1dc; padding-top: 10px; }
</style></head>
<body>
  <h1>${esc(orgName)}</h1>
  <div class="meta">Novice training report · ${esc(window_)} · generated ${esc(generated)}</div>

  <div class="grid">
    <div class="cell"><b>${data.sessions}</b><span>Sessions</span></div>
    <div class="cell"><b>${data.people}</b><span>People</span></div>
    <div class="cell"><b>${pct(data.passed)}%</b><span>Pass rate</span></div>
    <div class="cell"><b>${data.mean_score ?? "—"}</b><span>Mean score</span></div>
    <div class="cell"><b>${data.mean_bpm ?? "—"}</b><span>Mean rate (bpm)</span></div>
    <div class="cell"><b>${data.mean_depth_cm ?? "—"}</b><span>Mean depth (cm)</span></div>
  </div>

  <h2>Competence spread</h2>
  <table><tbody>
    ${[
      ["Strong (80+)", data.bands.strong, "#0ca30c"],
      ["Adequate (60–79)", data.bands.adequate, "#767570"],
      ["Weak (under 60)", data.bands.weak, "#d03b3b"],
    ].map(([l, v, c]) => `<tr><td style="width:40%">${esc(l)}</td>
      <td style="width:45%"><div class="bar"><i style="width:${pct(v as number)}%;background:${c}"></i></div></td>
      <td>${v} · ${pct(v as number)}%</td></tr>`).join("")}
  </tbody></table>

  <h2>What the model flags most</h2>
  ${data.faults.length === 0 ? "<p>Nothing recorded.</p>" : `<table><tbody>
    ${data.faults.map((f) => `<tr><td style="width:40%">${esc(humanise(f.label))}</td>
      <td style="width:45%"><div class="bar"><i style="width:${Math.round(f.mean_rate * 100)}%;background:#d03b3b"></i></div></td>
      <td>${Math.round(f.mean_rate * 100)}% of frames</td></tr>`).join("")}
  </tbody></table>`}

  ${data.weekly.length > 1 ? `<h2>Sessions per week</h2>
  <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Sessions per week">
    <line x1="${padL}" x2="${W - 10}" y1="${y(0)}" y2="${y(0)}" stroke="#e3e1dc" />
    <line x1="${padL}" x2="${W - 10}" y1="${y(peak)}" y2="${y(peak)}" stroke="#f0efec" />
    <text x="${padL - 6}" y="${y(peak) + 3}" font-size="9" fill="#6b6964" text-anchor="end">${peak}</text>
    <text x="${padL - 6}" y="${y(0) + 3}" font-size="9" fill="#6b6964" text-anchor="end">0</text>
    <path d="${line}" fill="none" stroke="#2a78d6" stroke-width="2" />
    ${data.weekly.map((w, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(w.sessions).toFixed(1)}" r="3" fill="#2a78d6" />`).join("")}
    <text x="${padL}" y="${H - 6}" font-size="9" fill="#6b6964">${esc(data.weekly[0].week)}</text>
    <text x="${W - 10}" y="${H - 6}" font-size="9" fill="#6b6964" text-anchor="end">${esc(data.weekly[data.weekly.length - 1].week)}</text>
  </svg>` : ""}

  ${data.by_course.length ? `<h2>By course</h2>
  <table>
    <thead><tr><th>Course</th><th>Sessions</th><th>Mean score</th></tr></thead>
    <tbody>${data.by_course.map((c) => `<tr><td>${esc(c.course_id)}</td><td>${c.sessions}</td><td>${c.mean_score ?? "—"}</td></tr>`).join("")}</tbody>
  </table>` : ""}

  <p class="foot">
    Novice is a training and assessment aid, not a medical device. Scores
    describe technique observed through a camera and are not a clinical
    judgement of anyone's ability to resuscitate a person.
  </p>
</body></html>`

  const w = window.open("", "_blank")
  if (!w) {
    // Pop-up blocked: fall back to a download so the report is not simply lost.
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `novice-report-${orgName.toLowerCase().replace(/\W+/g, "-")}.html`
    a.click()
    URL.revokeObjectURL(url)
    return
  }
  w.document.write(html)
  w.document.close()
  w.addEventListener("load", () => w.print())
}

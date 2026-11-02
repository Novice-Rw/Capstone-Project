import { useId, useState } from "react"

/**
 * Charts for the insights panel.
 *
 * Colour is assigned by the job it does, not by taste:
 *   competence spread is a polarity, so it is diverging — two hues with a
 *   neutral grey midpoint — and every band is directly labelled, so identity
 *   never rests on colour alone;
 *   sessions per week and the fault ranking are single series, so they take
 *   one hue each and need no legend; the title names them.
 *
 * Validated with the palette checker against the white card surface: CVD
 * separation and normal-vision separation both clear, contrast >= 3:1. The
 * midpoint reads grey by design, which is what a diverging midpoint is for.
 */
export const VIZ = {
  good: "#0ca30c",
  mid: "#767570",
  bad: "#d03b3b",
  series: "#2a78d6",
  grid: "rgba(10,10,10,0.10)",
  ink: "#0a0a0a",
  muted: "#6b6964",
} as const

type Point = { label: string; value: number }

/** Shared "show the numbers instead" affordance — identity never colour-only. */
function TableToggle({ rows, unit }: { rows: Point[]; unit?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="auth-link viz__table-toggle" onClick={() => setOpen((v) => !v)}>
        {open ? "Hide numbers" : "Show numbers"}
      </button>
      {open && (
        <div className="table-wrap">
          <table className="ap-table">
            <thead><tr><th>Item</th><th>Value</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <td>{r.label}</td>
                  <td>{r.value}{unit ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

/** Sessions over time. One series, 2px line, 8px markers, crosshair on hover. */
export function LineChart({ points, unit = "" }: { points: Point[]; unit?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const gid = useId()
  if (points.length === 0) return <p className="ap-muted">No data in this window.</p>

  const W = 720, H = 200, padL = 36, padR = 12, padT = 14, padB = 26
  const max = Math.max(1, ...points.map((p) => p.value))
  const innerW = W - padL - padR
  const innerH = H - padT - padB
  const x = (i: number) => padL + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)
  const y = (v: number) => padT + innerH - (v / max) * innerH

  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ")
  const area = `${d} L${x(points.length - 1).toFixed(1)},${padT + innerH} L${x(0).toFixed(1)},${padT + innerH} Z`
  const ticks = [0, Math.round(max / 2), max]

  return (
    <div className="viz">
      <svg viewBox={`0 0 ${W} ${H}`} className="viz__svg" role="img"
           aria-label={`Sessions per week, peak ${max}`}
           onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`g${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={VIZ.series} stopOpacity="0.16" />
            <stop offset="100%" stopColor={VIZ.series} stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke={VIZ.grid} strokeWidth="1" />
            <text x={padL - 8} y={y(t) + 3} textAnchor="end" fontSize="9" fill={VIZ.muted}>{t}</text>
          </g>
        ))}

        <path d={area} fill={`url(#g${gid})`} />
        <path d={d} fill="none" stroke={VIZ.series} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

        {points.map((p, i) => (
          <circle key={p.label} cx={x(i)} cy={y(p.value)} r={hover === i ? 5 : 3.5}
                  fill={VIZ.series} stroke="#fff" strokeWidth="2" />
        ))}

        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + innerH}
                stroke={VIZ.ink} strokeOpacity="0.25" strokeWidth="1" />
        )}

        {/* Hit targets wider than the marks. */}
        {points.map((p, i) => (
          <rect key={`h${p.label}`} x={x(i) - innerW / Math.max(points.length, 1) / 2} y={padT}
                width={innerW / Math.max(points.length, 1)} height={innerH}
                fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}

        <text x={padL} y={H - 8} fontSize="9" fill={VIZ.muted}>{points[0].label}</text>
        {points.length > 1 && (
          <text x={W - padR} y={H - 8} fontSize="9" fill={VIZ.muted} textAnchor="end">
            {points[points.length - 1].label}
          </text>
        )}
      </svg>

      {hover !== null && (
        <div className="viz__tip">
          <strong>{points[hover].value}{unit}</strong> · week of {points[hover].label}
        </div>
      )}
      <TableToggle rows={points} unit={unit} />
    </div>
  )
}

/**
 * Competence spread. Diverging: good and bad poles with a neutral middle,
 * every band labelled so colour is never the only signal.
 */
export function DivergingBars({ bands, total }: { bands: { label: string; value: number; tone: "good" | "mid" | "bad" }[]; total: number }) {
  const [hover, setHover] = useState<string | null>(null)
  return (
    <div className="viz">
      {bands.map((b) => {
        const pct = total > 0 ? Math.round((b.value / total) * 100) : 0
        return (
          <div key={b.label} className="vbar"
               onMouseEnter={() => setHover(b.label)} onMouseLeave={() => setHover(null)}>
            <div className="vbar__head">
              <span>{b.label}</span>
              <span className="ap-sub" style={{ marginTop: 0 }}>
                {b.value} · {pct}%
              </span>
            </div>
            <div className="vbar__track">
              <div className="vbar__fill"
                   style={{ width: `${pct}%`, background: VIZ[b.tone],
                            opacity: hover && hover !== b.label ? 0.55 : 1 }} />
            </div>
          </div>
        )
      })}
      <TableToggle rows={bands.map((b) => ({ label: b.label, value: b.value }))} />
    </div>
  )
}

/** Ranked magnitude, one series. */
export function RankedBars({ points, unit = "" }: { points: Point[]; unit?: string }) {
  const [hover, setHover] = useState<string | null>(null)
  if (points.length === 0) return <p className="ap-muted">Nothing recorded.</p>
  const max = Math.max(...points.map((p) => p.value), 1)
  return (
    <div className="viz">
      {points.map((p) => (
        <div key={p.label} className="vbar"
             onMouseEnter={() => setHover(p.label)} onMouseLeave={() => setHover(null)}>
          <div className="vbar__head">
            <span>{p.label}</span>
            <span className="ap-sub" style={{ marginTop: 0 }}>{p.value}{unit}</span>
          </div>
          <div className="vbar__track">
            <div className="vbar__fill"
                 style={{ width: `${(p.value / max) * 100}%`, background: VIZ.bad,
                          opacity: hover && hover !== p.label ? 0.55 : 1 }} />
          </div>
        </div>
      ))}
      <TableToggle rows={points} unit={unit} />
    </div>
  )
}

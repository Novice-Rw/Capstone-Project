import { useCallback, useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import type { Organisation } from "../lib/supabase"

type SeatState = {
  used: number
  paid: number
  in_trial: boolean
  paid_until: string | null
  price: number
}

type Invoice = {
  id: string
  reference: string
  seats: number
  price_per_seat_usd: number
  months: number
  total_usd: number
  period_start: string
  period_end: string
  status: "pending" | "paid" | "void"
  requested_at: string
}

const DAY = 86_400_000

/**
 * Seats and invoices, for an owner.
 *
 * A seat is an active trainee. Staff are not billed because staff cannot
 * train. During the trial seats are unlimited — the point of a trial is to
 * find out how many you need.
 */
export default function Billing({ org }: { org: Organisation }) {
  const [seats, setSeats] = useState<SeatState | null>(null)
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [want, setWant] = useState(10)
  const [months, setMonths] = useState(12)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const [s, i] = await Promise.all([
      supabase.rpc("app_org_seat_state", { p_org: org.id }),
      supabase.from("invoices").select("*").eq("organisation_id", org.id).order("requested_at", { ascending: false }),
    ])
    const st = (s.data as SeatState) ?? null
    setSeats(st)
    if (st) setWant(Math.max(st.used, st.paid, 10))
    setInvoices((i.data ?? []) as Invoice[])
    setLoading(false)
  }, [org.id])

  useEffect(() => {
    void load()
  }, [load])

  async function request() {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc("app_request_invoice", {
      p_org: org.id,
      p_seats: want,
      p_months: months,
    })
    setBusy(false)
    if (error) return setError(error.message)
    const r = data as { ok: boolean; reason?: string }
    if (!r?.ok) return setError(r?.reason ?? "Could not create the invoice.")
    await load()
  }

  if (loading) return <section className="ap-section"><h2 className="ap-h2">Billing</h2><p className="ap-muted">Loading…</p></section>
  if (!seats) return null

  const price = Number(seats.price) || 15
  const total = (price * want * months).toFixed(2)
  const trialLeft = org.trial_ends_at ? Math.ceil((new Date(org.trial_ends_at).getTime() - Date.now()) / DAY) : null
  const paidLeft = seats.paid_until ? Math.ceil((new Date(seats.paid_until).getTime() - Date.now()) / DAY) : null
  const over = !seats.in_trial && seats.used > seats.paid

  return (
    <section className="ap-section">
      <h2 className="ap-h2">Seats and billing</h2>
      <p className="ap-muted">
        ${price} per trainee per month. Trainers and owners are not billed —
        they cannot train, so there would be nothing to charge for.
      </p>

      <div className="stat-row">
        <Stat label="Trainees" value={String(seats.used)} warn={over} />
        <Stat label="Seats paid" value={seats.in_trial ? "unlimited (trial)" : String(seats.paid)} />
        <Stat
          label={seats.in_trial ? "Trial ends in" : "Paid until"}
          value={
            seats.in_trial
              ? trialLeft !== null ? `${Math.max(trialLeft, 0)} days` : "—"
              : seats.paid_until ? new Date(seats.paid_until).toLocaleDateString() : "not paid"
          }
          warn={seats.in_trial ? (trialLeft ?? 0) <= 7 : (paidLeft ?? -1) < 14}
        />
      </div>

      {over && (
        <div className="panel panel--warn">
          <strong>More trainees than seats</strong>
          <p>
            {seats.used} active against {seats.paid} paid. Existing trainees
            keep working; new invitations cannot be accepted until there are
            seats for them.
          </p>
        </div>
      )}

      <div className="invoice-build">
        <div className="auth-field">
          <label htmlFor="b-seats">Seats</label>
          <input id="b-seats" type="number" min={1} max={10000} value={want}
                 onChange={(e) => setWant(Math.max(1, Number(e.target.value) || 1))} />
        </div>
        <div className="auth-field">
          <label htmlFor="b-months">Months</label>
          <select id="b-months" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
            {[1, 3, 6, 12, 24].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="invoice-build__total">
          <span className="stat__label">Total</span>
          <strong>${total}</strong>
        </div>
        <button className="button button--light" onClick={request} disabled={busy}>
          {busy ? "Working…" : "Request invoice"}
        </button>
      </div>
      {error && <p className="auth-error">{error}</p>}
      <p className="auth-fine">
        We issue the invoice and confirm payment by hand — there is no card
        form yet. Access extends from the end of what you have already paid
        for, so renewing early adds time rather than losing it.
      </p>

      {invoices.length > 0 && (
        <div className="table-wrap">
          <table className="ap-table">
            <thead>
              <tr><th>Reference</th><th>Seats</th><th>Period</th><th>Total</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td><strong>{i.reference}</strong><span className="ap-sub">{new Date(i.requested_at).toLocaleDateString()}</span></td>
                  <td>{i.seats} × {i.months}m</td>
                  <td className="ap-muted">
                    {new Date(i.period_start).toLocaleDateString()} – {new Date(i.period_end).toLocaleDateString()}
                  </td>
                  <td>${Number(i.total_usd).toFixed(2)}</td>
                  <td>
                    <span className={i.status === "paid" ? "pill pill--ok" : i.status === "void" ? "pill" : "pill pill--warn"}>
                      {i.status}
                    </span>
                  </td>
                  <td>
                    <button className="auth-link" onClick={() => printInvoice(i, org)}>Download</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={warn ? "stat stat--warn" : "stat"}>
      <span className="stat__value" style={{ fontSize: "1.3rem" }}>{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  )
}

/** Same approach as the insights report: the browser already prints to PDF. */
function printInvoice(i: Invoice, org: Organisation) {
  const esc = (v: unknown) =>
    String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!))
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<title>${esc(i.reference)} — Novice</title>
<style>
  @page { margin: 20mm; }
  body { font: 13px/1.65 Arial, Helvetica, sans-serif; color: #0a0a0a; }
  h1 { font-size: 20px; margin: 0; }
  .ref { color: #6b6964; font-size: 11px; margin-bottom: 26px; }
  table { width: 100%; border-collapse: collapse; margin-top: 18px; }
  th { text-align: left; font-size: 9px; letter-spacing: .1em; text-transform: uppercase;
       color: #6b6964; border-bottom: 1px solid #e3e1dc; padding: 8px 8px 8px 0; }
  td { padding: 10px 8px 10px 0; border-bottom: 1px solid #f0efec; }
  .total td { font-weight: 700; border-bottom: 0; font-size: 15px; }
  .status { display: inline-block; padding: 3px 9px; border: 1px solid #e3e1dc; font-size: 11px; }
  .foot { margin-top: 32px; font-size: 10px; color: #6b6964; border-top: 1px solid #e3e1dc; padding-top: 10px; }
</style></head><body>
  <h1>Invoice ${esc(i.reference)}</h1>
  <div class="ref">
    ${esc(org.name)} · issued ${esc(new Date(i.requested_at).toLocaleDateString())} ·
    <span class="status">${esc(i.status)}</span>
  </div>
  <table>
    <thead><tr><th>Description</th><th>Seats</th><th>Months</th><th>Unit</th><th>Amount</th></tr></thead>
    <tbody>
      <tr>
        <td>Novice training seats<br /><span style="color:#6b6964;font-size:11px">
          ${esc(new Date(i.period_start).toLocaleDateString())} – ${esc(new Date(i.period_end).toLocaleDateString())}
        </span></td>
        <td>${i.seats}</td><td>${i.months}</td>
        <td>$${Number(i.price_per_seat_usd).toFixed(2)}</td>
        <td>$${Number(i.total_usd).toFixed(2)}</td>
      </tr>
      <tr class="total"><td colspan="4">Total due</td><td>$${Number(i.total_usd).toFixed(2)}</td></tr>
    </tbody>
  </table>
  <p class="foot">
    A seat is one active trainee. Trainers and owners are not billed. Quote
    ${esc(i.reference)} when paying. Novice is a training and assessment aid,
    not a medical device.
  </p>
</body></html>`
  const w = window.open("", "_blank")
  if (!w) return
  w.document.write(html)
  w.document.close()
  w.addEventListener("load", () => w.print())
}

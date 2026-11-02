import { useCallback, useEffect, useState } from "react"
import { supabase } from "../lib/supabase"

type Invoice = {
  id: string
  organisation: string
  reference: string
  seats: number
  months: number
  total_usd: number
  period_start: string
  period_end: string
  status: "pending" | "paid" | "void"
  requested_at: string
  paid_at: string | null
}

/**
 * Invoices across every tenant, and the one action that grants access.
 *
 * Marking paid is what extends paid_until and raises seats_paid — done in
 * app_mark_invoice_paid so the money and the access can never disagree.
 */
export default function AdminInvoices() {
  const [rows, setRows] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase.rpc("app_admin_invoices")
    setRows((data as Invoice[]) ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function markPaid(id: string, reference: string) {
    setBusy(id)
    setError(null)
    const { data, error } = await supabase.rpc("app_mark_invoice_paid", {
      p_invoice: id,
      p_note: `marked paid in console · ${reference}`,
    })
    setBusy(null)
    if (error) return setError(error.message)
    const r = data as { ok: boolean; reason?: string }
    if (!r?.ok) return setError(r?.reason ?? "Could not mark it paid.")
    await load()
  }

  const pending = rows.filter((r) => r.status === "pending")

  return (
    <section className="ap-section">
      <h2 className="ap-h2">Invoices</h2>
      <p className="ap-muted">
        {pending.length} awaiting payment. Marking one paid extends that
        organisation's access and raises its seat count.
      </p>
      {error && <p className="auth-error">{error}</p>}
      {loading && <p className="ap-muted">Loading…</p>}

      {rows.length === 0 && !loading ? (
        <p className="ap-muted">No invoices yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="ap-table">
            <thead>
              <tr>
                <th>Organisation</th><th>Reference</th><th>Seats</th>
                <th>Period</th><th>Total</th><th>Status</th><th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id}>
                  <td><strong>{i.organisation}</strong></td>
                  <td>{i.reference}<span className="ap-sub">{new Date(i.requested_at).toLocaleDateString()}</span></td>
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
                    {i.status === "pending" && (
                      <button className="auth-link" disabled={busy === i.id}
                              onClick={() => markPaid(i.id, i.reference)}>
                        Mark paid
                      </button>
                    )}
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

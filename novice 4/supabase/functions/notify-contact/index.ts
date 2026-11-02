// Emails a contact enquiry to the Novice inbox.
//
// The form already writes the enquiry to contact_messages, so nothing is
// lost if this never runs. What it adds is that somebody finds out — a
// table nobody opens is not an inbox.
//
// This has to be a function rather than browser code for two reasons: the
// mail provider's key must not ship in a public bundle, and a browser
// cannot send mail. Deploy with:
//   supabase functions deploy notify-contact --no-verify-jwt
//   supabase secrets set RESEND_API_KEY=...  CONTACT_TO=noviceafrica@gmail.com
//
// --no-verify-jwt is deliberate: the sender is an anonymous visitor on the
// public site. The function therefore validates its own input and does not
// trust anything it is given.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!))

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS })
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405, headers: { ...CORS, "Content-Type": "application/json" },
    })
  }

  const key = Deno.env.get("RESEND_API_KEY")
  const to = Deno.env.get("CONTACT_TO") ?? "noviceafrica@gmail.com"
  const from = Deno.env.get("CONTACT_FROM") ?? "Novice <onboarding@resend.dev>"
  if (!key) {
    return new Response(JSON.stringify({ error: "mail_not_configured" }), {
      status: 503, headers: { ...CORS, "Content-Type": "application/json" },
    })
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: "bad_json" }), {
      status: 400, headers: { ...CORS, "Content-Type": "application/json" },
    })
  }

  const name = String(body.name ?? "").trim().slice(0, 120)
  const email = String(body.email ?? "").trim().slice(0, 160)
  const interest = String(body.interest ?? "").trim().slice(0, 120)
  const message = String(body.message ?? "").trim().slice(0, 4000)

  // Length-capped above and checked here, so a malformed or oversized post
  // cannot turn this into someone else's mail relay.
  if (!email.includes("@") || message.length < 2) {
    return new Response(JSON.stringify({ error: "invalid" }), {
      status: 400, headers: { ...CORS, "Content-Type": "application/json" },
    })
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      // So a reply in the inbox goes to the person who wrote, not to Novice.
      reply_to: email,
      subject: `Novice enquiry · ${interest || "general"} · ${name || email}`,
      html: `<h2>New enquiry from novice.africa</h2>
<p><strong>Name:</strong> ${esc(name) || "—"}<br />
<strong>Email:</strong> ${esc(email)}<br />
<strong>Interest:</strong> ${esc(interest) || "—"}</p>
<hr />
<p style="white-space:pre-wrap">${esc(message)}</p>`,
    }),
  })

  if (!res.ok) {
    return new Response(JSON.stringify({ error: "send_failed", detail: await res.text() }), {
      status: 502, headers: { ...CORS, "Content-Type": "application/json" },
    })
  }
  return new Response(JSON.stringify({ ok: true }), {
    headers: { ...CORS, "Content-Type": "application/json" },
  })
})

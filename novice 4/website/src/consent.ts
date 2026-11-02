/**
 * Consent-gated first-party analytics.
 *
 * Novice runs under ALU Research Ethics Committee conditions and Rwanda's
 * Law No. 058/2021 on personal data protection. Both make the same demand:
 * nothing that identifies or follows a person may be stored before that
 * person agrees, and the agreement has to be as easy to refuse as to give.
 *
 * So the rules this module enforces are:
 *   - Nothing non-essential is written before an explicit Accept.
 *   - Reject is a real choice, stored, and honoured on every later visit.
 *   - The only cookie that exists without consent is the record of the
 *     consent decision itself, which is what makes "do not ask again" work.
 *   - No third-party tag, pixel, or ad network. Events go to our own
 *     Supabase, so nobody else gets to build a profile out of a trainee
 *     practising chest compressions.
 *   - The visitor id is a random value, not a fingerprint, and it dies when
 *     consent is withdrawn.
 */

import { SUPABASE } from "./config"

const CONSENT_COOKIE = "novice_consent"
const VISITOR_COOKIE = "novice_vid"
const ONE_YEAR = 365 * 24 * 60 * 60

export type ConsentState = "granted" | "denied" | "unset"

function readCookie(name: string): string | null {
  const hit = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`))
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null
}

function writeCookie(name: string, value: string, maxAgeSeconds: number) {
  // SameSite=Lax keeps the cookie off cross-site requests; Secure keeps it
  // off plain HTTP. Both are first-party and scoped to this site only.
  const secure = location.protocol === "https:" ? "; Secure" : ""
  document.cookie =
    `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeSeconds}` +
    `; Path=/; SameSite=Lax${secure}`
}

function deleteCookie(name: string) {
  document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`
}

export function getConsent(): ConsentState {
  const v = readCookie(CONSENT_COOKIE)
  return v === "granted" || v === "denied" ? v : "unset"
}

export function grantConsent() {
  writeCookie(CONSENT_COOKIE, "granted", ONE_YEAR)
  if (!readCookie(VISITOR_COOKIE)) {
    writeCookie(VISITOR_COOKIE, crypto.randomUUID(), ONE_YEAR)
  }
  track("consent_granted")
}

export function denyConsent() {
  // Clear first, then record the refusal. A visitor who changes their mind
  // to "no" must not keep the id they were given while it was "yes".
  deleteCookie(VISITOR_COOKIE)
  writeCookie(CONSENT_COOKIE, "denied", ONE_YEAR)
}

/** Lets someone change their mind later, from the footer. */
export function resetConsent() {
  deleteCookie(VISITOR_COOKIE)
  deleteCookie(CONSENT_COOKIE)
}

/**
 * Records a product event. A no-op unless consent was granted — the guard is
 * here rather than at each call site so a future caller cannot forget it.
 */
export function track(event: string, properties: Record<string, unknown> = {}) {
  if (getConsent() !== "granted") return
  if (!SUPABASE.url || !SUPABASE.anonKey) return

  const payload = {
    event,
    properties,
    visitor_id: readCookie(VISITOR_COOKIE),
    path: location.pathname,
    // Referrer host only. The full URL can carry search terms and tokens.
    referrer_host: document.referrer ? new URL(document.referrer).host : null,
    occurred_at: new Date().toISOString(),
  }

  // keepalive so an event fired during navigation still leaves the page.
  void fetch(`${SUPABASE.url}/rest/v1/web_events`, {
    method: "POST",
    headers: {
      apikey: SUPABASE.anonKey,
      Authorization: `Bearer ${SUPABASE.anonKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {})
}

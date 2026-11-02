export const NOVICE_CONFIG = {
  contactEmail: "noviceafrica@gmail.com",
  /**
   * The Flutter app at /app/ is now only the CPR session itself — camera,
   * pose, scoring. Everything around it (who you are, which organisation
   * released the course, whether you may train at all) belongs to the new
   * signed-in product, so nothing links to /app/home any more: that screen
   * is the old product's front door and reaching it skips the gate.
   *
   * A trainee enters at /app/consent, which states what the camera does and
   * then goes straight to /app/training.
   */
  sessionUrl: "/app/consent",
  country: "Rwanda",
  region: "Africa",
  traineePriceUsd: 15,
  /** Shown as a banner and in the footer; the platform is not finished. */
  status: "under-development",
  /**
   * The model Space sleeps when idle. Touching /health on intent to click
   * wakes it so the first real session does not pay the cold start.
   */
  modelHealthUrl: "https://jeanrobert-novice.hf.space/health",
} as const

/**
 * Supabase, read from Vercel env at build time. Both values are public by
 * design (anon key). Anything that must not be world-readable has to be
 * enforced by row-level security on the table, never by hiding this key.
 */
export const SUPABASE = {
  url: import.meta.env.VITE_SUPABASE_URL ?? "",
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? "",
} as const

export type ContactMessage = {
  name: string
  email: string
  interest: string
  message: string
}

export type TrainingSessionRequest = {
  procedure: "cpr"
  locale: string
}

export interface NovicePlatformGateway {
  startTrainingSession(request: TrainingSessionRequest): Promise<{
    sessionId: string
  }>
  submitContact(message: ContactMessage): Promise<void>
}

export function createContactEmailLink(message: ContactMessage) {
  const subject = encodeURIComponent(`Novice enquiry · ${message.interest}`)
  const body = encodeURIComponent(
    `Name: ${message.name}\nEmail: ${message.email}\nInterest: ${message.interest}\n\n${message.message}`,
  )

  return `mailto:${NOVICE_CONFIG.contactEmail}?subject=${subject}&body=${body}`
}

/**
 * Posts an enquiry to Supabase, falling back to the mail client.
 *
 * The table requires an anon INSERT-only policy and no SELECT — an enquiry
 * list that anyone could read back with the shipped key would be worse than
 * no form at all. Until `contact_messages` exists with that policy, this
 * returns false and the caller opens the mailto link, so no enquiry is lost.
 */
export async function submitContactMessage(message: ContactMessage): Promise<boolean> {
  if (!SUPABASE.url || !SUPABASE.anonKey) return false
  try {
    const res = await fetch(`${SUPABASE.url}/rest/v1/contact_messages`, {
      method: "POST",
      headers: {
        apikey: SUPABASE.anonKey,
        Authorization: `Bearer ${SUPABASE.anonKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ ...message, source: "website" }),
    })
    if (res.status !== 201) return false

    // Recorded. Now make sure a person hears about it — a table nobody opens
    // is not an inbox. Deliberately not awaited into the result: the enquiry
    // is already safe, and a mail outage should not tell the sender their
    // message failed.
    void fetch(`${SUPABASE.url}/functions/v1/notify-contact`, {
      method: "POST",
      headers: {
        apikey: SUPABASE.anonKey,
        Authorization: `Bearer ${SUPABASE.anonKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    }).catch(() => {})

    return true
  } catch {
    return false
  }
}

/** Wakes the sleeping model Space. Fire-and-forget; failures are irrelevant. */
let warmed = false
export function warmModel() {
  if (warmed) return
  warmed = true
  void fetch(NOVICE_CONFIG.modelHealthUrl, { mode: "no-cors" }).catch(() => {})
}
